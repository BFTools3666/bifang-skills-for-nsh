import { colorScheme, effect, Text, View, type JSX } from "nsh";
import { Application, currentWindow, Menu, Window, windows } from "nsh/desktop";
import { t, type LocaleTag } from "nsh/i18n";
import { Action } from "./App.shared";
import { palette, tokens } from "./tokens";
__DESKTOP_OPTIONAL_IMPORTS__

let sequence = 0;

export function DesktopPanel(props: {
  language: LocaleTag;
  title: string;
  showControls: boolean;
  onSettings: () => void;
  renderWindow: () => JSX.Element;
}) {
  const win = currentWindow();
  const openWindow = () => Window.open(props.renderWindow, {
    id: `window-${++sequence}`,
    title: props.title,
    kind: "normal",
  });
  const showAll = () => {
    for (const window of windows()) window.show();
    win.focus();
  };
  const close = () => { __DESKTOP_CLOSE__ };
  const quit = () => Application.quit();
  effect(() => win.set({ title: win.main ? props.title : `${props.title} · ${win.id.slice("window-".length)}` }));

  if (win.main) {
    Application.on("reopen", () => win.focus());
    effect(() => Menu.setApplicationMenu([
      { label: t("desktop_actions", { locale: props.language }), submenu: [
        { label: t("new_window", { locale: props.language }), onSelect: openWindow },
        { label: t("show_all", { locale: props.language }), onSelect: showAll },
        { label: t("settings", { locale: props.language }), onSelect: () => { win.focus(); props.onSettings(); } },
      ] },
    ]));
    __TRAY_SETUP__
  }
  __DEEP_LINK_SETUP__

  return (
    <>
      {props.showControls && <View style={{ gap: tokens.settingsGap }}>
        <Text style={{ color: palette(colorScheme()).foreground, fontSize: tokens.body }}>{t("windows", { locale: props.language })}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: tokens.optionGap }}>
          <Action label={t("new_window", { locale: props.language })} onPress={openWindow} />
          <Action label={t("show_all", { locale: props.language })} onPress={showAll} />
          <Action label={t("close_window", { locale: props.language })} onPress={close} />
          <Action label={t("quit", { locale: props.language })} onPress={quit} />
        </View>
        __DEEP_LINK_NODE__
      </View>}
    </>
  );
}
