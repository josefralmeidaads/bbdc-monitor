import { Button, Page, Section, ThemeSelector } from "@bbdc/ui";
import { useLogout } from "../auth.js";

export function SettingsPage() {
  const logout = useLogout();
  return (
    <Page title="Configurações">
      <Section id="aparencia" question="Como o app deve aparecer?">
        <ThemeSelector />
      </Section>
      <Section id="acesso" question="Quem pode abrir este aparelho?">
        <p className="mt-0 max-w-[65ch] text-ink-2">
          Este aparelho fica conectado por 30 dias, renovando com o uso. Sair encerra a sessão agora; para entrar de novo, use a senha do BBDC
          Monitor.
        </p>
        <Button onClick={() => logout.mutate()} disabled={logout.isPending}>
          {logout.isPending ? "Saindo…" : "Sair deste aparelho"}
        </Button>
      </Section>
    </Page>
  );
}
