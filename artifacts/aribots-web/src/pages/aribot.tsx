import { Link } from "wouter";
import { MessageSquareOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AriWorkspace } from "@/components/ari/AriWorkspace";
import { STANDALONE } from "@/lib/amr";

/** Ask Ari inside the stewardship workspace. */
export default function Aribot() {
  if (STANDALONE) {
    return (
      <div className="mx-auto flex h-full w-full max-w-2xl flex-col items-center justify-center px-6 py-10 text-center">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-accent text-accent-foreground">
          <MessageSquareOff className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          Ask Ari needs a server
        </h1>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
          The chat retrieves from PubMed and current guidelines through a model API, which needs a
          key that cannot safely be shipped to a browser. This build runs the stewardship engine
          entirely on your device, so there is no backend to hold one.
        </p>
        <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground">
          Everything the chat would explain is already computed and shown on the case itself: the
          organism differential and why each entry is on it, the coverage arithmetic behind the
          ranking, the allergy assessment, and the reasoning for the 48 to 72 hour decision.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button asChild>
            <Link href="/dashboard">Back to the dashboard</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/guidance">How Ari decides</Link>
          </Button>
        </div>
      </div>
    );
  }

  return <AriWorkspace product="amr" />;
}
