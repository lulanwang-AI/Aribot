import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import React, { useMemo, useState } from "react";

import { Chip, Empty, ErrorText, Input, ListRow, Loading, Screen, SectionTitle } from "@/components/ui";
import { TIER_LABELS, TIER_TONE, amrApi, caseKeys, type ReferenceData, type SpectrumTier } from "@/lib/amr";

const TIER_ORDER: SpectrumTier[] = ["narrow", "moderate", "broad", "extended", "reserve"];

type Agent = ReferenceData["agents"][number];
type Item = { kind: "tier"; tier: SpectrumTier } | { kind: "agent"; agent: Agent };

export default function FormularyScreen() {
  const reference = useQuery({ queryKey: caseKeys.reference, queryFn: amrApi.reference, staleTime: Infinity });
  const [search, setSearch] = useState("");

  // One flat list (tier heading, then its agents) so the rows virtualise.
  const items = useMemo(() => {
    const needle = search.trim().toLowerCase();
    const agents = (reference.data?.agents ?? []).filter(
      (a) => !needle || a.name.toLowerCase().includes(needle) || a.drugClass.toLowerCase().includes(needle) || a.shortName.toLowerCase().includes(needle),
    );
    const out: Item[] = [];
    for (const tier of TIER_ORDER) {
      const group = agents.filter((a) => a.tier === tier).sort((a, b) => a.name.localeCompare(b.name));
      if (!group.length) continue;
      out.push({ kind: "tier", tier });
      for (const agent of group) out.push({ kind: "agent", agent });
    }
    return out;
  }, [reference.data, search]);

  return (
    <Screen
      title="Formulary"
      subtitle={reference.data ? `${reference.data.agents.length} agents · knowledge base ${reference.data.knowledgeBaseVersion}` : undefined}
      testID="screen-formulary"
      list={{
        data: items,
        keyExtractor: (item) => (item.kind === "tier" ? `tier-${item.tier}` : item.agent.id),
        renderItem: (item) =>
          item.kind === "tier" ? (
            <SectionTitle>{TIER_LABELS[item.tier]} spectrum</SectionTitle>
          ) : (
            <ListRow
              title={item.agent.name}
              subtitle={`${item.agent.drugClass} · ${item.agent.routes.join(", ")}`}
              right={item.agent.restricted ? <Chip label="Restricted" tone="warn" small /> : undefined}
              badge={TIER_LABELS[item.agent.tier]}
              badgeTone={TIER_TONE[item.agent.tier]}
              onPress={() => router.push(`/agent/${item.agent.id}`)}
              testID={`row-agent-${item.agent.id}`}
            />
          ),
        header: (
          <>
            <Input value={search} onChangeText={setSearch} placeholder="Search agent or class" autoCorrect={false} testID="input-formulary-search" />
            <ErrorText error={reference.error} onRetry={() => reference.refetch()} retrying={reference.isFetching} />
          </>
        ),
        empty: reference.isLoading ? <Loading label="Loading the formulary" /> : reference.data ? <Empty text="No agent matches that search." icon="search" /> : null,
      }}
    >
      {null}
    </Screen>
  );
}
