import aribotLogoPath from "@assets/aribot-mark-primary-1024_1777274279204.png";
import { useMemo, useState } from "react";
import { Link, useLocation } from "wouter";
import { useQuery } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Folder,
  FolderInput,
  FolderPlus,
  LogOut,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Pencil,
  Plug,
  Plus,
  Settings,
  ShieldCheck,
  SquarePen,
  Sun,
  Trash2,
} from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  useSidebar,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/hooks/use-theme";
import { useRole, type AppRole } from "@/lib/role";
import { useAriStore, type AriProject, type AriTab } from "@/stores/ariStore";
import { useAriRuntime } from "@/lib/ariChat";
import type { User } from "@shared/schema";

interface Notifications {
  chats: number;
}

const TOOLS = [
  { title: "Pre-charting", url: "/pre-charting" },
  { title: "Consult", url: "/clinical-chat" },
  { title: "SOAP note", url: "/soap" },
  { title: "Visit summary", url: "/visit-summary" },
  { title: "Workflow history", url: "/workflow-history" },
];

const ROLE_LABELS: Record<AppRole, string> = {
  physician: "Clinician",
  medstudent: "Student",
  admin: "Admin",
};

type View = "chats" | "projects";
type PendingDelete =
  | { kind: "chat"; id: string; name: string }
  | { kind: "project"; id: string; name: string }
  | null;

const DAY = 24 * 60 * 60 * 1000;

/** Recency buckets for the chat list, newest first. */
function groupByRecency(tabs: AriTab[]): { label: string; tabs: AriTab[] }[] {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const today = start.getTime();
  const buckets: { label: string; tabs: AriTab[] }[] = [
    { label: "Today", tabs: [] },
    { label: "Yesterday", tabs: [] },
    { label: "Last 7 days", tabs: [] },
    { label: "Older", tabs: [] },
  ];
  for (const t of tabs) {
    if (t.updatedAt >= today) buckets[0].tabs.push(t);
    else if (t.updatedAt >= today - DAY) buckets[1].tabs.push(t);
    else if (t.updatedAt >= today - 7 * DAY) buckets[2].tabs.push(t);
    else buckets[3].tabs.push(t);
  }
  return buckets.filter((b) => b.tabs.length > 0);
}

export function AppSidebar() {
  const [location, setLocation] = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const auth = useAuth();
  const { theme, setTheme } = useTheme();
  const [role, setRole, isServerAdmin] = useRole();
  const { data: user } = useQuery<User>({ queryKey: ["/api/me"] });
  const { data: notifs } = useQuery<Notifications>({ queryKey: ["/api/notifications"] });

  const tabs = useAriStore((s) => s.tabs);
  const activeTabId = useAriStore((s) => s.activeTabId);
  const projects = useAriStore((s) => s.projects);
  const newTab = useAriStore((s) => s.newTab);
  const switchTab = useAriStore((s) => s.switchTab);
  const closeTab = useAriStore((s) => s.closeTab);
  const renameTab = useAriStore((s) => s.renameTab);
  const createProject = useAriStore((s) => s.createProject);
  const renameProject = useAriStore((s) => s.renameProject);
  const deleteProject = useAriStore((s) => s.deleteProject);
  const moveTabToProject = useAriStore((s) => s.moveTabToProject);
  const streams = useAriRuntime((s) => s.streams);

  const [view, setView] = useState<View>("chats");
  const [toolsOpen, setToolsOpen] = useState(false);
  const [openProjects, setOpenProjects] = useState<Record<string, boolean>>({});
  const [editing, setEditing] = useState<{ kind: "chat" | "project"; id: string } | null>(null);
  const [editDraft, setEditDraft] = useState("");
  const [addingProject, setAddingProject] = useState(false);
  const [projectDraft, setProjectDraft] = useState("");
  const [pendingDelete, setPendingDelete] = useState<PendingDelete>(null);

  const onChat = location === "/aribot";
  const isDark = theme === "dark";

  // Conversations worth listing: anything with content, plus the open one.
  const listed = useMemo(
    () =>
      tabs
        .filter((t) => t.messages.length > 0 || t.id === activeTabId)
        .sort((a, b) => b.updatedAt - a.updatedAt),
    [tabs, activeTabId]
  );
  const groups = useMemo(() => groupByRecency(listed), [listed]);
  const unread = notifs?.chats ?? 0;

  function goToChat() {
    if (!onChat) setLocation("/aribot");
    if (isMobile) setOpenMobile(false);
  }

  function openChat(id: string) {
    switchTab(id);
    goToChat();
  }

  function startChat(projectId?: string | null) {
    newTab({ projectId: projectId ?? null });
    goToChat();
  }

  function startEdit(kind: "chat" | "project", id: string, current: string) {
    setEditing({ kind, id });
    setEditDraft(current);
  }

  function commitEdit() {
    if (editing) {
      const value = editDraft.trim();
      if (value) {
        if (editing.kind === "chat") renameTab(editing.id, value.slice(0, 80));
        else renameProject(editing.id, value);
      }
    }
    setEditing(null);
    setEditDraft("");
  }

  function commitProject() {
    const name = projectDraft.trim();
    if (name) {
      const id = createProject(name);
      setOpenProjects((o) => ({ ...o, [id]: true }));
    }
    setAddingProject(false);
    setProjectDraft("");
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    if (pendingDelete.kind === "chat") closeTab(pendingDelete.id);
    else deleteProject(pendingDelete.id);
    setPendingDelete(null);
  }

  function renderChat(tab: AriTab, indent = false) {
    const active = onChat && tab.id === activeTabId;
    const isEditing = editing?.kind === "chat" && editing.id === tab.id;
    const busy = Boolean(streams[tab.id]) || tab.reviews.some((r) => r.status === "running");
    if (isEditing) {
      return (
        <li key={tab.id} className={cn(indent && "pl-4")}>
          <input
            autoFocus
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditing(null);
            }}
            maxLength={80}
            className="h-8 w-full rounded-md border border-sidebar-border bg-background px-2 text-[13px] outline-none focus:border-foreground/30"
            aria-label="Chat name"
            data-testid={`input-rename-chat-${tab.id}`}
          />
        </li>
      );
    }
    return (
      <li key={tab.id} className={cn("group/row relative", indent && "pl-4")}>
        <button
          type="button"
          onClick={() => openChat(tab.id)}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex h-8 w-full items-center gap-2 rounded-md pl-2 pr-8 text-left text-[13px] transition-colors",
            active
              ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
              : "text-sidebar-foreground/85 hover:bg-sidebar-accent/60"
          )}
          title={tab.title}
          data-testid={`nav-chat-${tab.id}`}
        >
          <span className="min-w-0 flex-1 truncate">{tab.title || "New chat"}</span>
          {busy && (
            <span
              className="h-1.5 w-1.5 shrink-0 animate-pulse rounded-full bg-primary"
              aria-label="Working"
            />
          )}
        </button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 data-[state=open]:opacity-100 max-md:opacity-100"
              aria-label={`Options for ${tab.title || "chat"}`}
              data-testid={`button-chat-menu-${tab.id}`}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-48">
            <DropdownMenuItem onSelect={() => startEdit("chat", tab.id, tab.title)}>
              <Pencil className="mr-2 h-3.5 w-3.5" />
              Rename
            </DropdownMenuItem>
            <DropdownMenuSub>
              <DropdownMenuSubTrigger>
                <FolderInput className="mr-2 h-3.5 w-3.5" />
                Move to project
              </DropdownMenuSubTrigger>
              <DropdownMenuSubContent className="w-48">
                {projects.length === 0 && (
                  <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                    No projects yet
                  </DropdownMenuLabel>
                )}
                {projects.map((p) => (
                  <DropdownMenuItem
                    key={p.id}
                    onSelect={() => moveTabToProject(tab.id, p.id)}
                    data-testid={`menu-move-${tab.id}-${p.id}`}
                  >
                    <span className="min-w-0 flex-1 truncate">{p.name}</span>
                    {tab.projectId === p.id && <Check className="ml-2 h-3.5 w-3.5" />}
                  </DropdownMenuItem>
                ))}
                {tab.projectId && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => moveTabToProject(tab.id, null)}>
                      Remove from project
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuSubContent>
            </DropdownMenuSub>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="text-destructive focus:text-destructive"
              onSelect={() =>
                tab.messages.length > 0
                  ? setPendingDelete({ kind: "chat", id: tab.id, name: tab.title })
                  : closeTab(tab.id)
              }
              data-testid={`menu-delete-chat-${tab.id}`}
            >
              <Trash2 className="mr-2 h-3.5 w-3.5" />
              Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </li>
    );
  }

  function renderProject(project: AriProject) {
    const chats = listed.filter((t) => t.projectId === project.id && t.messages.length > 0);
    const open = openProjects[project.id] ?? false;
    const isEditing = editing?.kind === "project" && editing.id === project.id;
    return (
      <li key={project.id} data-testid={`project-${project.id}`}>
        {isEditing ? (
          <input
            autoFocus
            value={editDraft}
            onChange={(e) => setEditDraft(e.target.value)}
            onBlur={commitEdit}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitEdit();
              if (e.key === "Escape") setEditing(null);
            }}
            maxLength={60}
            className="h-8 w-full rounded-md border border-sidebar-border bg-background px-2 text-[13px] outline-none focus:border-foreground/30"
            aria-label="Project name"
          />
        ) : (
          <div className="group/row relative">
            <button
              type="button"
              onClick={() => setOpenProjects((o) => ({ ...o, [project.id]: !open }))}
              aria-expanded={open}
              className="flex h-8 w-full items-center gap-2 rounded-md pl-2 pr-14 text-left text-[13px] text-sidebar-foreground/90 hover:bg-sidebar-accent/60"
              data-testid={`button-project-${project.id}`}
            >
              <ChevronRight
                className={cn("h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")}
              />
              <Folder className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
              <span className="min-w-0 flex-1 truncate font-medium">{project.name}</span>
              <span className="shrink-0 text-[11px] tabular-nums text-muted-foreground">{chats.length}</span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded text-muted-foreground opacity-0 hover:bg-background hover:text-foreground focus-visible:opacity-100 group-hover/row:opacity-100 data-[state=open]:opacity-100 max-md:opacity-100"
                  aria-label={`Options for ${project.name}`}
                  data-testid={`button-project-menu-${project.id}`}
                >
                  <MoreHorizontal className="h-3.5 w-3.5" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-48">
                <DropdownMenuItem onSelect={() => startChat(project.id)}>
                  <SquarePen className="mr-2 h-3.5 w-3.5" />
                  New chat here
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => startEdit("project", project.id, project.name)}>
                  <Pencil className="mr-2 h-3.5 w-3.5" />
                  Rename
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  onSelect={() => setPendingDelete({ kind: "project", id: project.id, name: project.name })}
                >
                  <Trash2 className="mr-2 h-3.5 w-3.5" />
                  Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
        {open && (
          <ul className="mt-0.5 space-y-0.5">
            {chats.map((t) => renderChat(t, true))}
            <li className="pl-4">
              <button
                type="button"
                onClick={() => startChat(project.id)}
                className="flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                data-testid={`button-project-new-chat-${project.id}`}
              >
                <Plus className="h-3.5 w-3.5" />
                New chat
              </button>
            </li>
          </ul>
        )}
      </li>
    );
  }

  const footerLink =
    "flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-sidebar-foreground/85 transition-colors hover:bg-sidebar-accent/60 data-[active=true]:bg-sidebar-accent data-[active=true]:font-medium data-[active=true]:text-sidebar-accent-foreground";

  return (
    <Sidebar>
      <SidebarHeader className="gap-3 px-3 pb-2 pt-3">
        <Link href="/aribot" className="flex items-center gap-2" onClick={() => isMobile && setOpenMobile(false)}>
          <img src={aribotLogoPath} alt="" className="h-6 w-6 rounded object-contain" />
          <span className="text-[15px] font-semibold tracking-tight" data-testid="text-app-name">
            ARIbots
          </span>
        </Link>

        <button
          type="button"
          onClick={() => startChat(null)}
          className="flex h-9 w-full items-center gap-2 rounded-lg border border-sidebar-border bg-background px-3 text-left text-[13px] font-medium text-foreground shadow-[0_1px_0_rgba(0,0,0,0.02)] transition-colors hover:bg-sidebar-accent/50"
          data-testid="button-new-chat"
        >
          <SquarePen className="h-4 w-4 text-muted-foreground" />
          New chat
        </button>

        <div
          className="grid grid-cols-2 rounded-lg bg-sidebar-accent/70 p-0.5 text-[12px] font-medium"
          role="tablist"
          aria-label="Left panel"
        >
          {(["chats", "projects"] as View[]).map((v) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-7 rounded-md capitalize transition-colors",
                view === v
                  ? "bg-background text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              )}
              data-testid={`tab-sidebar-${v}`}
            >
              {v}
            </button>
          ))}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 pb-2">
        {view === "chats" ? (
          groups.length === 0 ? (
            <p className="px-2 py-3 text-[12px] text-muted-foreground">No chats yet.</p>
          ) : (
            <div className="space-y-3" data-testid="list-sidebar-chats">
              {groups.map((g) => (
                <section key={g.label}>
                  <h3 className="px-2 pb-1 text-[11px] font-medium text-muted-foreground">{g.label}</h3>
                  <ul className="space-y-0.5">{g.tabs.map((t) => renderChat(t))}</ul>
                </section>
              ))}
            </div>
          )
        ) : (
          <div data-testid="list-sidebar-projects">
            {addingProject ? (
              <input
                autoFocus
                value={projectDraft}
                onChange={(e) => setProjectDraft(e.target.value)}
                onBlur={commitProject}
                onKeyDown={(e) => {
                  if (e.key === "Enter") commitProject();
                  if (e.key === "Escape") {
                    setAddingProject(false);
                    setProjectDraft("");
                  }
                }}
                maxLength={60}
                placeholder="Project name"
                className="mb-1 h-8 w-full rounded-md border border-sidebar-border bg-background px-2 text-[13px] outline-none placeholder:text-muted-foreground focus:border-foreground/30"
                aria-label="New project name"
                data-testid="input-new-project"
              />
            ) : (
              <button
                type="button"
                onClick={() => setAddingProject(true)}
                className="mb-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-left text-[13px] text-muted-foreground hover:bg-sidebar-accent/60 hover:text-foreground"
                data-testid="button-new-project"
              >
                <FolderPlus className="h-3.5 w-3.5" />
                New project
              </button>
            )}
            {projects.length === 0 && !addingProject ? (
              <p className="px-2 py-2 text-[12px] leading-relaxed text-muted-foreground">
                Group related chats, such as a service, a patient panel or a protocol you are writing.
              </p>
            ) : (
              <ul className="space-y-0.5">{projects.map(renderProject)}</ul>
            )}
          </div>
        )}
      </SidebarContent>

      <SidebarFooter className="gap-0.5 border-t border-sidebar-border px-2 py-2">
        <Link
          href="/chats"
          className={footerLink}
          data-active={location === "/chats"}
          onClick={() => isMobile && setOpenMobile(false)}
          data-testid="nav-chats"
        >
          <MessageCircle className="h-4 w-4 text-muted-foreground" />
          <span className="flex-1">Messages</span>
          {unread > 0 && location !== "/chats" && (
            <span
              className="rounded-full bg-foreground/10 px-1.5 text-[11px] font-medium tabular-nums text-foreground"
              data-testid="badge-chats"
            >
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Link>

        <Collapsible open={toolsOpen} onOpenChange={setToolsOpen}>
          <CollapsibleTrigger
            className={footerLink}
            data-active={TOOLS.some((t) => t.url === location)}
            data-testid="nav-clinical"
          >
            <ClipboardList className="h-4 w-4 text-muted-foreground" />
            <span className="flex-1">Clinical tools</span>
            <ChevronDown
              className={cn("h-3.5 w-3.5 text-muted-foreground transition-transform", !toolsOpen && "-rotate-90")}
            />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <ul className="space-y-0.5 py-0.5 pl-6">
              {TOOLS.map((t) => (
                <li key={t.url}>
                  <Link
                    href={t.url}
                    className={footerLink}
                    data-active={location === t.url}
                    onClick={() => isMobile && setOpenMobile(false)}
                    data-testid={`nav-${t.url.slice(1)}`}
                  >
                    {t.title}
                  </Link>
                </li>
              ))}
            </ul>
          </CollapsibleContent>
        </Collapsible>

        <Link
          href="/connections"
          className={footerLink}
          data-active={location === "/connections"}
          onClick={() => isMobile && setOpenMobile(false)}
          data-testid="nav-connections"
        >
          <Plug className="h-4 w-4 text-muted-foreground" />
          Connections
        </Link>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="mt-1 flex h-10 w-full items-center gap-2 rounded-md px-2 text-left hover:bg-sidebar-accent/60"
              data-testid="button-user-menu"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-foreground/10 text-[11px] font-semibold text-foreground">
                {user?.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  (user?.name || "?").replace(/^Dr\.?\s+/i, "").slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium leading-tight text-foreground">
                  {user?.name || "Account"}
                </span>
                <span className="block truncate text-[11px] leading-tight text-muted-foreground">
                  {ROLE_LABELS[role]}
                  {user?.credential ? ` · ${user.credential}` : ""}
                </span>
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" side="top" className="w-56">
            <DropdownMenuItem onSelect={() => setLocation("/account")} data-testid="menu-account">
              <Settings className="mr-2 h-3.5 w-3.5" />
              Account
            </DropdownMenuItem>
            {role === "admin" && (
              <DropdownMenuItem onSelect={() => setLocation("/admin")} data-testid="menu-admin">
                <ShieldCheck className="mr-2 h-3.5 w-3.5" />
                Admin
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setTheme(isDark ? "light" : "dark")} data-testid="menu-theme">
              {isDark ? <Sun className="mr-2 h-3.5 w-3.5" /> : <Moon className="mr-2 h-3.5 w-3.5" />}
              {isDark ? "Light mode" : "Dark mode"}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="text-[11px] font-normal text-muted-foreground">View as</DropdownMenuLabel>
            {(["physician", "medstudent", "admin"] as AppRole[])
              .filter((r) => r !== "admin" || isServerAdmin)
              .map((r) => (
                <DropdownMenuItem key={r} onSelect={() => setRole(r)} data-testid={`role-btn-${r}`}>
                  <span className="flex-1">{ROLE_LABELS[r]}</span>
                  {role === r && <Check className="h-3.5 w-3.5" />}
                </DropdownMenuItem>
              ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => auth.signOut()} data-testid="menu-signout">
              <LogOut className="mr-2 h-3.5 w-3.5" />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>

      <AlertDialog open={pendingDelete !== null} onOpenChange={(o) => !o && setPendingDelete(null)}>
        <AlertDialogContent data-testid="dialog-sidebar-delete">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {pendingDelete?.kind === "project" ? "Delete this project?" : "Delete this chat?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {pendingDelete?.kind === "project"
                ? `"${pendingDelete.name}" will be removed. Its chats stay in your history.`
                : `"${pendingDelete?.name}" will be removed from this browser. This cannot be undone.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={confirmDelete} data-testid="button-confirm-delete">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Sidebar>
  );
}
