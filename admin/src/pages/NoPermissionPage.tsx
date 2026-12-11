import { accountUrl, webUrl } from "@/auth/auth";
import { useSession } from "@/auth/SessionContext";
import { usePreferences } from "@/lib/preferences";
import { AccessCard } from "@/components/AccessCard";
import { forgetRefusal } from "@/auth/refusal";

/**
 * For accounts that are not operators. It stays until the person asks to try again, so a reload does not send a
 * refused account back to yappio-auth over and over.
 */
export function NoPermissionPage() {
  const { copy } = usePreferences();
  const { signIn } = useSession();
  const text = copy.workspace.noPermission;

  const tryAgain = () => {
    forgetRefusal();
    signIn("/");
  };

  return (
    <AccessCard title={text.title}>
      <p className="alert error" role="alert">
        {text.body}
      </p>
      <p>
        <a className="button" href={webUrl}>
          {text.mainSite}
        </a>
      </p>
      <p>
        <button type="button" className="link" onClick={tryAgain}>
          {text.tryAgain}
        </button>
      </p>
      <p className="muted">
        {text.accountHint}{" "}
        <a className="link" href={accountUrl}>
          {text.account}
        </a>
      </p>
    </AccessCard>
  );
}
