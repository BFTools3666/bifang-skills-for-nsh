import { Text, View } from "nsh";
import { isAvailable } from "nsh/desktop";
import { t, type LocaleTag } from "nsh/i18n";
import { Button } from "./ui";

export const nativeDesktop = isAvailable;
export const Action = Button;

/** Shared product view: desktop, mobile, Web, and terminal entries render this module. */
export function HomeContent(props: { language: LocaleTag; title: string }) {
  return (
    <View class="gap-3">
      <Text class="text-xl font-semibold text-foreground">{props.title}</Text>
      <Text class="text-sm text-muted-foreground">
        {t("neutral", { locale: props.language })}
      </Text>
    </View>
  );
}
