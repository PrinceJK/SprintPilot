import { useEffect, useState } from "react";
import { Plug, Unplug, Copy, ArrowUpRight, Smartphone } from "lucide-react";
import type { AiConnect as Client, ConnectionState as State } from "@tensorpass/aiconnect";
import { loadClient } from "../lib/sdk";
export function useConnection() {
  const [client, setClient] = useState<Client>();
  const [state, setState] = useState<State>({ status: "checking" });
  const [error, setError] = useState("");
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true,
      off: (() => void) | undefined;
    const start = async () => {
      try {
        const sdk: Client = await loadClient();
        if (!active) return;
        setClient(sdk);
        setState(sdk.state);
        off = sdk.subscribe((s) => {
          setError("");
          setState(s);
        });
      } catch {
        if (active)
          setError("AI Connect could not load. Check your connection or use a local template.");
      }
    };
    start();
    return () => {
      active = false;
      off?.();
    };
  }, [attempt]);
  async function run(action: () => Promise<void>) {
    setError("");
    try {
      await action();
    } catch {
      setError("Connection interrupted. Allow pop-ups or choose another method.");
    }
  }
  return {
    client,
    state,
    connected: state.status === "connected",
    error,
    run,
    retry: () => {
      setError("");
      retry(attempt + 1);
    },
  };
}
export type Connection = ReturnType<typeof useConnection>;
export function Connect({
  ai,
  brief,
  back,
  resume,
}: {
  ai: Connection;
  brief: string;
  back: () => void;
  resume: boolean;
}) {
  const { client, state, error, connected, run } = ai;
  const [copy, setCopy] = useState("");
  const route = client?.walletRoute;
  const status = {
    checking: "Looking for AI Wallet…",
    connecting: "Approve access in AI Wallet.",
    disconnected: "Choose an account below.",
    noWallet: "No wallet detected. Sign in or install AI Wallet.",
    connected: "Ready to generate drafts.",
    signingIn: "Complete sign-in in your browser.",
    error: "Connection unsuccessful. Try again.",
  }[state.status];
  return (
    <>
      <p>
        Connect your own account to draft stories, goals and release notes. You review each draft
        before saving.
      </p>
      <div className="aiinfo">
        <Plug size={22} />
        <div role="status">
          <b>{state.status === "connected" ? state.providerName || "Connected" : "AI Connect"}</b>
          <small>{error || status}</small>
        </div>
      </div>
      {!connected && brief.trim() && (
        <div className="tw-mb-5 tw-rounded-xl tw-bg-slate-50 tw-p-4">
          <small>
            Another browser may open during sign-in. Copy your requirement so you can paste it
            there, or return here to resume.
          </small>
          <button
            className="link"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(brief);
                setCopy("Copied");
              } catch {
                setCopy("Select the text and copy it manually.");
              }
            }}
          >
            <Copy size={15} />
            Copy requirement
          </button>
          <small role="status">{copy}</small>
          {copy && copy !== "Copied" && (
            <textarea readOnly value={brief} onFocus={(e) => e.target.select()} />
          )}
        </div>
      )}
      <div className="choices">
        {!client ? (
          error && (
            <button className="outline" onClick={ai.retry}>
              Retry connection
            </button>
          )
        ) : connected ? (
          <button
            className="outline"
            data-act="disconnect"
            onClick={() => run(() => client.disconnect())}
          >
            <Unplug size={16} />
            Disconnect
          </button>
        ) : state.status === "signingIn" ? (
          <button className="outline" onClick={() => client.cancelSignIn()}>
            Cancel sign-in
          </button>
        ) : (
          <>
            {client.webAccounts.map((a) => (
              <button
                key={a}
                data-act={a}
                className="outline"
                onClick={() => run(() => client.signIn(a))}
              >
                <ArrowUpRight size={16} />
                Sign in with {a === "tensorpass" ? "TensorPass" : "OpenRouter"}
              </button>
            ))}
            {route?.kind === "androidApp" && state.status === "noWallet" ? (
              client.localAccess === "denied" ? (
                <small>
                  Allow local network access for this site in Chrome to open TensorPass.
                </small>
              ) : (
                <button className="primary" onClick={() => run(() => client.handOverToApp())}>
                  <Smartphone size={16} />
                  Open TensorPass app
                </button>
              )
            ) : route && "appUrl" in route && route.appUrl && state.status === "noWallet" ? (
              <a className="outline" href={route.appUrl}>
                Open TensorPass
              </a>
            ) : (
              <button
                className="primary"
                data-act="wallet"
                disabled={state.status === "connecting"}
                onClick={() => run(() => client.connect())}
              >
                <Plug size={16} />
                Connect AI Wallet
              </button>
            )}
            <a target="_blank" rel="noopener noreferrer" href={client.installUrl}>
              Get AI Wallet <ArrowUpRight size={15} />
            </a>
          </>
        )}
      </div>
      <p>Use non-confidential requirements. Your AI provider may charge for usage.</p>
      <footer>
        <button className="primary" data-act="back" onClick={back}>
          {resume ? "Resume draft" : "Done"}
        </button>
      </footer>
    </>
  );
}
