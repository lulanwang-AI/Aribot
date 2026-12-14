import { AriWorkspace } from "@/components/ari/AriWorkspace";

/** The ARIbots clinical assistant. The left panel carries history and projects. */
export default function Aribot() {
  return <AriWorkspace product="aribots" shell="sidebar" />;
}
