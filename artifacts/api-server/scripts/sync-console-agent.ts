/**
 * Push Ari's prompt, model and sources to the Anthropic Console agent.
 *
 * The repo is the source of truth: src/ari/prompt.ts holds the prompt and
 * src/ari/capabilities.ts the sources. This script writes them to the agent
 * the app reads at request time, creating a new agent version.
 *
 *   pnpm --filter @workspace/api-server run ari:sync-console            (dry run)
 *   pnpm --filter @workspace/api-server run ari:sync-console -- --apply
 *
 * It needs ANTHROPIC_API_KEY and never prints it. Skills attached to the
 * agent in the Console are left as they are.
 */
import fs from "fs";
import { ARI_SOURCES } from "../src/ari/capabilities";
import { ARI_PROTOCOL_MARKER, renderConsolePrompt } from "../src/ari/prompt";

const AGENT_ID = (process.env.ARI_AGENT_ID || "").trim() || "agent_01P34DKitZer6wQanKMYMjLD";
const BETA = "managed-agents-2026-04-01";
const APPLY = process.argv.includes("--apply");
const OUT = (process.argv.find((a) => a.startsWith("--out=")) || "").slice(6);

const MODEL = {
  id: (process.env.ARI_CONSOLE_MODEL || "").trim() || "claude-opus-5-5",
  speed: (process.env.ARI_CONSOLE_SPEED || "").trim() || "fast",
  effort: "medium",
};

const DESCRIPTION =
  "Clinical decision support for licensed physicians, nurses and pharmacists. Each capability loads its own skill and " +
  "calls only the sources it needs: PubMed, society guidelines, FDA labels, ClinicalTrials.gov, CMS coverage and the " +
  "clinician's connected systems. Answers lead with the recommendation and cite what was retrieved. The app runs a " +
  "quick take beside the sourced answer and hands longer evidence reviews to background runs.";

async function api(method: string, body?: unknown): Promise<any> {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) throw new Error("ANTHROPIC_API_KEY is not set.");
  const resp = await fetch(`https://api.anthropic.com/v1/agents/${encodeURIComponent(AGENT_ID)}`, {
    method,
    headers: {
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-beta": BETA,
      "content-type": "application/json",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const json: any = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(`Console API ${method} failed (HTTP ${resp.status}): ${json?.error?.message || "no message"}`);
  }
  return json;
}

function summarise(agent: any) {
  return {
    name: agent.name,
    version: agent.version,
    model: agent.model,
    systemChars: typeof agent.system === "string" ? agent.system.length : 0,
    protocolPrompt: typeof agent.system === "string" && agent.system.includes(ARI_PROTOCOL_MARKER),
    mcpServers: (agent.mcp_servers || []).map((s: any) => s.name),
    tools: (agent.tools || []).map((t: any) => (t.mcp_server_name ? `mcp_toolset:${t.mcp_server_name}` : t.type)),
    skills: (agent.skills || []).map((s: any) => s.skill_id),
  };
}

async function main() {
  const current = await api("GET");
  const before = summarise(current);

  const servers = Object.values(ARI_SOURCES)
    .filter((s) => s.kind === "mcp" && s.url)
    .map((s) => ({ type: "url", name: s.id, url: s.url as string }));

  // Keep whatever non-MCP tools the agent already has, and give every source
  // a toolset shaped like the ones already there.
  const existingTools: any[] = Array.isArray(current.tools) ? current.tools : [];
  const template = existingTools.find((t) => t.type === "mcp_toolset") || {
    configs: [],
    default_config: { enabled: true, permission_policy: { type: "always_allow" } },
  };
  const tools = [
    ...existingTools.filter((t) => t.type !== "mcp_toolset"),
    ...servers.map((s) => ({
      type: "mcp_toolset",
      mcp_server_name: s.name,
      configs: template.configs ?? [],
      default_config: template.default_config,
    })),
  ];

  const update = {
    version: current.version,
    system: renderConsolePrompt(),
    model: MODEL,
    description: DESCRIPTION,
    mcp_servers: servers,
    tools,
  };

  const report: any = {
    agentId: AGENT_ID,
    applied: false,
    before,
    planned: {
      model: MODEL,
      systemChars: update.system.length,
      mcpServers: servers.map((s) => s.name),
      tools: tools.map((t: any) => (t.mcp_server_name ? `mcp_toolset:${t.mcp_server_name}` : t.type)),
    },
    unchanged: current.system === update.system && JSON.stringify(before.mcpServers) === JSON.stringify(servers.map((s) => s.name)) && current.model?.id === MODEL.id && current.model?.speed === MODEL.speed,
  };

  if (APPLY && !report.unchanged) {
    const updated = await api("POST", update);
    report.applied = true;
    report.after = summarise(updated);
  }

  const text = JSON.stringify(report, null, 1);
  if (OUT) fs.writeFileSync(OUT, text);
  console.log(text);
  console.log(
    report.unchanged
      ? "Console agent already matches the repo."
      : APPLY
        ? `Console agent updated to version ${report.after?.version}.`
        : "Dry run. Re-run with --apply to update the Console agent.",
  );
}

main().catch((err) => {
  const message = String(err?.message || err);
  if (OUT) fs.writeFileSync(OUT, JSON.stringify({ error: message }, null, 1));
  console.error(message);
  process.exit(1);
});
