import { resource, Text, View } from "nsh";
import { isAvailable } from "nsh/desktop";
import { t, type LocaleTag } from "nsh/i18n";
import { Scaffold } from "__PROJECT_ID__/native";
import { Button } from "./ui";

export const nativeDesktop = isAvailable;
export const Action = Button;

/** Shared product view: desktop, mobile, Web, and terminal entries render this module. */
export function HomeContent(props: { language: LocaleTag; title: string }) {
  const initialized = resource(() => Scaffold.status());

  return (
    <View class="gap-3">
      <Text class="text-xl font-semibold text-foreground">{props.title}</Text>
      <Text class="text-sm text-muted-foreground">
        {t(initialized.loading() ? "status_loading" : initialized.error() ? "status_error" : initialized() === true ? "neutral" : "status_uninitialized", { locale: props.language })}
      </Text>
    </View>
  );
}
