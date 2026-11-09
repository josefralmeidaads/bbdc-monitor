import { Page, Section, ThemeSelector } from "@bbdc/ui";

export function SettingsPage() {
  return (
    <Page title="Configurações">
      <Section id="aparencia" question="Como o app deve aparecer?">
        <ThemeSelector />
      </Section>
    </Page>
  );
}
