import { appInfo, signal, Text, View } from "nsh";
import { Collapsible } from "nsh/base";
import { t, type LocaleTag } from "nsh/i18n";
import { Scaffold } from "__PROJECT_ID__/native";
import { Button, Card } from "./ui";

const owner = __OWNER__;

/** Bundled support copy is selected by language; release notes come from the paired Rust build. */
export function AboutPage(props: { language: LocaleTag }) {
  const notesOpen = signal(false);
  const labels = () => (__ABOUT_COPY__);
  const disclaimerItems = () => labels().disclaimerItems.map((text, index) => ({ id: index + 1, text }));

  return (
    <View class="w-full max-w-[880px] self-center gap-6">
      <View class="gap-2">
        <Text class="text-xl font-semibold text-foreground">{t("about", { locale: props.language })}</Text>
        <Text class="text-sm text-muted-foreground">v{appInfo().version}</Text>
      </View>

      <Card>
        <Text class="text-base font-semibold text-card-foreground">{labels().contact}</Text>
        <View class="gap-2">
          <Text class="text-sm font-semibold leading-6 text-card-foreground">{owner}</Text>
          <Text class="text-sm leading-6 text-muted-foreground">{labels().contactDetail}</Text>
        </View>
        <Text class="text-sm leading-6 text-muted-foreground">{labels().thanks}</Text>
      </Card>

      <Collapsible
        open={notesOpen()}
        class="w-full gap-3 rounded-xl border border-border bg-card p-5"
        content={
          <View class="border-t border-border pt-3">
            <Text class="text-sm leading-6 text-card-foreground">{Scaffold.releaseNotes(props.language === "zh")}</Text>
          </View>
        }
      >
        <View class="flex-row flex-wrap items-center gap-3">
          <Text class="min-w-0 flex-1 text-base font-semibold text-card-foreground">{labels().releaseNotes}</Text>
          <Button
            variant="subtle"
            label={labels().releaseNotes}
            expanded={notesOpen()}
            onPress={() => notesOpen.update((open) => !open)}
          />
        </View>
      </Collapsible>

      <Card>
        <Text class="text-base font-semibold text-card-foreground">{labels().disclaimer}</Text>
        <View class="gap-3">
          <Each of={disclaimerItems()} key={(item) => item.id}>
            {(item) => (
              <View class="flex-row gap-2">
                <Text class="text-sm leading-6 text-muted-foreground">{item().id}.</Text>
                <Text class="min-w-0 flex-1 text-sm leading-6 text-card-foreground">{item().text}</Text>
              </View>
            )}
          </Each>
        </View>
      </Card>
    </View>
  );
}
