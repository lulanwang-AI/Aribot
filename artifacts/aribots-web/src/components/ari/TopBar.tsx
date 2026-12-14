import { useState } from "react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
import { Button } from "@/components/ui/button";
import { Info, LogOut, Moon, PanelLeft, Sun } from "lucide-react";
import { cn } from "@/lib/utils";
import { useSidebar } from "@/components/ui/sidebar";
import { useAriStore, type AriMode } from "@/stores/ariStore";
import { useAuth } from "@/lib/auth";
import { useTheme } from "@/hooks/use-theme";
import { ExplainerSheet } from "@/components/ari/ExplainerSheet";
import { HistorySheet } from "@/components/ari/HistorySheet";

interface TopBarProps {
  onClear: () => void;
  /**
   * "sidebar" when the left panel already carries history, theme and sign-out,
   * so the bar only needs the panel toggle, the chat name and the mode.
   */
  shell?: "sidebar" | "standalone";
}

export function TopBar({ onClear, shell = "standalone" }: TopBarProps) {
  const { toggleSidebar } = useSidebar();
  const title = useAriStore(
    (s) => s.tabs.find((t) => t.id === s.activeTabId)?.title || "New chat"
  );
  const auth = useAuth();
  const { theme, setTheme } = useTheme();
  const mode = useAriStore((s) => s.mode);
  const setMode = useAriStore((s) => s.setMode);
  const messages = useAriStore((s) => s.messages);
  const resetSession = useAriStore((s) => s.resetSession);
  const isDark = theme === "dark";
  const hasMessages = messages.length > 0;

  const [pendingMode, setPendingMode] = useState<AriMode | null>(null);

  function handleModeChange(next: AriMode) {
    if (next === mode) return;
    if (messages.length > 0) {
      setPendingMode(next);
      return;
    }
    setMode(next);
  }

  function confirmModeSwitch() {
    if (pendingMode) {
      setMode(pendingMode);
      resetSession();
      onClear();
    }
    setPendingMode(null);
  }

  const isSwitchToEr = pendingMode === "er";

  const isEr = mode === "er";
  const inShell = shell === "sidebar";

  const iconButton =
    "h-8 w-8 text-muted-foreground hover:text-foreground";

  return (
    <>
      <div
        className={cn(
          "flex h-12 shrink-0 items-center justify-between gap-2 px-3 sm:px-4",
          isEr && "shadow-[inset_0_2px_0_0_rgb(225,29,72)]"
        )}
        data-testid="topbar-ari"
      >
        <div className="flex min-w-0 flex-1 items-center gap-1.5">
          {inShell ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={iconButton}
                onClick={toggleSidebar}
                aria-label="Toggle the left panel"
                title="Toggle the left panel"
                data-testid="button-sidebar-toggle"
              >
                <PanelLeft className="h-4 w-4" />
              </Button>
              {hasMessages && (
                <h1
                  className="min-w-0 truncate text-sm font-medium text-foreground"
                  data-testid="text-ari-title"
                  title={title}
                >
                  {title}
                </h1>
              )}
            </>
          ) : (
            <h1 className="px-1 text-sm font-semibold text-foreground" data-testid="text-ari-title">
              Ari
            </h1>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Tabs value={mode} onValueChange={(v) => handleModeChange(v as AriMode)}>
            <TabsList className="h-8 gap-0.5 rounded-lg bg-muted p-0.5" data-testid="tabs-ari-mode">
              <TabsTrigger
                value="ari"
                title="Verified: reads guidelines and literature, and checks every reference"
                className="h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-foreground data-[state=active]:shadow-sm"
                data-testid="tab-ari-mode-ari"
              >
                Verified
              </TabsTrigger>
              <TabsTrigger
                value="er"
                title="Rapid: answers from the model alone, with no sources checked"
                className="h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground data-[state=active]:bg-background data-[state=active]:text-rose-600 data-[state=active]:shadow-sm dark:data-[state=active]:text-rose-400"
                data-testid="tab-ari-mode-er"
              >
                Rapid
              </TabsTrigger>
            </TabsList>
          </Tabs>
          {!inShell && <HistorySheet />}
          <ExplainerSheet
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className={iconButton}
                aria-label="What can Ari do?"
                title="What can Ari do?"
                data-testid="button-ari-explainer"
              >
                <Info className="h-4 w-4" />
              </Button>
            }
          />
          {!inShell && (
            <>
              <Button
                variant="ghost"
                size="icon"
                className={iconButton}
                onClick={() => setTheme(isDark ? "light" : "dark")}
                data-testid="button-ari-theme-toggle"
                aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
                title={isDark ? "Switch to light mode" : "Switch to dark mode"}
              >
                {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </Button>
              {auth?.signOut && (
                <Button
                  variant="ghost"
                  size="icon"
                  className={iconButton}
                  onClick={auth.signOut}
                  data-testid="button-ari-signout"
                  aria-label="Sign out"
                  title="Sign out"
                >
                  <LogOut className="h-4 w-4" />
                </Button>
              )}
            </>
          )}
        </div>
      </div>

      <AlertDialog
        open={pendingMode !== null}
        onOpenChange={(open) => {
          if (!open) setPendingMode(null);
        }}
      >
        <AlertDialogContent data-testid="dialog-ari-mode-switch">
          <AlertDialogHeader>
            <AlertDialogTitle>
              {isSwitchToEr ? "Switch to rapid mode?" : "Switch to verified mode?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {isSwitchToEr
                ? "Rapid mode disables source verification. Answers come from the model's training alone and are not checked against current guidelines or your antibiogram. Switch to rapid mode?"
                : "Switching modes clears the current conversation. Continue?"}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-ari-mode-cancel">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmModeSwitch}
              className={
                isSwitchToEr
                  ? "bg-red-600 text-white hover:bg-red-700"
                  : undefined
              }
              data-testid="button-ari-mode-confirm"
            >
              {isSwitchToEr ? "Switch to rapid mode" : "Switch and clear"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
