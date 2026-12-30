import { appInfo, cleanup, LayoutAnimation, locale, mount, platform, reduceMotion, Scroll, setColorScheme, signal, Storage, Text, View, windowSize, type JSX } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { setLocale, t } from "nsh/i18n";
import { HomeContent, nativeDesktop } from "./App.shared";
import { tokens } from "./tokens";
import { Card, ChoiceGroup, MobileTabItem, NavItem } from "./ui";
__DESKTOP_IMPORT__
__ABOUT_IMPORT__
__SPONSOR_IMPORT__
__LOGO_IMPORT__

type Page = "home" | "settings" | "about" | "sponsor";
const COMPACT_SIDEBAR = __COMPACT__;
const NAME_ZH = __NAME_ZH__;
const NAME_EN = __NAME_EN__;
const terminal = platform.idiom === "terminal";
const nativeMobile = platform.os === "ios" || platform.os === "android";

function SettingsSection(props: { title: string; description: string; children: JSX.Element }) {
  return (
    <Card>
      <Text class="text-base font-semibold text-card-foreground">{props.title}</Text>
      <Text class="text-sm leading-6 text-muted-foreground">{props.description}</Text>
      {props.children}
    </Card>
  );
}

function SidebarToggle(props: { label: string; onPress: () => void }) {
  return (
    <BaseButton
      onPress={props.onPress}
      accessibilityLabel={props.label}
      class="mt-2 min-h-[34px] justify-center rounded-(--radius) border border-transparent px-3 transition duration-150 hover:bg-sidebar-accent focus-visible:border-ring"
    >
      <Text class="text-xs text-muted-foreground">{props.label}</Text>
    </BaseButton>
  );
}

type Language = "zh" | "en";

const language = (): Language => locale().startsWith("zh") ? "zh" : "en";
const appearance = signal<"system" | "light" | "dark">("system");
const collapsed = signal(false);

function App(props: { secondary?: boolean } = {}) {
  const page = signal<Page>("home");
  const error = signal("");
  const narrow = () => terminal || windowSize().width < tokens.narrow;
  const desktopRail = () => nativeDesktop && !narrow();
  const shortBrand = () => desktopRail() && (COMPACT_SIDEBAR || collapsed());
  const sidebarWidth = () => {
    if (nativeMobile || narrow()) return "100%";
    if (!nativeDesktop) return tokens.sidebarFallback;
    return shortBrand() ? tokens.sidebarCompact : tokens.sidebar;
  };
  const identity = appInfo();
  const beta = !identity.development && identity.id?.endsWith(".beta") && identity.name?.endsWith(" Beta");
  const title = () => (language() === "zh" ? NAME_ZH : NAME_EN) + (beta ? " Beta" : "");

  let live = true;
  cleanup(() => { live = false; });
  // A window receives Storage changes from other windows, never its own.
  Storage.on("change", ({ key, value }) => {
    if (key === null || key === "interface-language") setLocale(value === "zh" || value === "en" ? value : null);
  });
  void Storage.getItem("interface-language").then(
    (saved) => { if (live && (saved === "zh" || saved === "en")) setLocale(saved); },
    () => { if (live) error.set(t("storage_error", { locale: language() })); },
  );
  if (!props.secondary) {
    void Storage.getItem("appearance").then(
      (saved) => {
        if (live && (saved === "system" || saved === "light" || saved === "dark")) {
          appearance.set(saved);
          setColorScheme(saved);
        }
      },
      () => { if (live) error.set(t("storage_error", { locale: language() })); },
    );
    if (nativeDesktop && !COMPACT_SIDEBAR) {
      void Storage.getItem("sidebar-collapsed").then(
        (saved) => { if (live) collapsed.set(saved === "true"); },
        () => { if (live) error.set(t("storage_error", { locale: language() })); },
      );
    }
  }

  async function saveLanguage(next: Language) {
    try {
      await Storage.setItem("interface-language", next);
      setLocale(next);
      error.set("");
    } catch {
      error.set(t("storage_error", { locale: language() }));
    }
  }

  async function saveAppearance(next: "system" | "light" | "dark") {
    try {
      await Storage.setItem("appearance", next);
      appearance.set(next);
      setColorScheme(next);
      error.set("");
    } catch {
      error.set(t("storage_error", { locale: language() }));
    }
  }

  async function toggleSidebar() {
    const next = !collapsed();
    try {
      await Storage.setItem("sidebar-collapsed", String(next));
      if (!reduceMotion()) LayoutAnimation.configureNext(LayoutAnimation.create(180));
      collapsed.set(next);
      error.set("");
    } catch {
      error.set(t("storage_error", { locale: language() }));
    }
  }

  const primaryNavigation = (rail: boolean) => (
    <NavItem label={t("home", { locale: language() })} selected={page() === "home"} rail={rail} onPress={() => page.set("home")} />
  );

  const secondaryNavigation = (rail: boolean) => (
    <>
      __SPONSOR_NAV__
      <NavItem label={t("settings", { locale: language() })} selected={page() === "settings"} rail={rail} onPress={() => page.set("settings")} />
      __ABOUT_NAV__
    </>
  );

  return (
    <View class={`flex-1 bg-background ${nativeMobile || narrow() ? "flex-col" : "flex-row"}`}>
      <View
        class={`${nativeMobile ? "pt-[env(safe-area-inset-top)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" : ""} ${desktopRail() ? "border-r border-sidebar-border bg-sidebar" : "bg-card"}`}
        style={{ width: sidebarWidth() }}
      >
        <View class={`p-3.5 ${desktopRail() ? "flex-1" : "gap-3"}`}>
          <View class={`flex-row items-center gap-2.5 ${desktopRail() ? "min-h-16 border-b border-sidebar-border px-1.5 pb-3.5" : ""}`}>
            __LOGO_NODE__
            <View class="min-w-0 flex-1 gap-0.5">
              <If when={desktopRail() && !shortBrand()}>
                <Text class="text-[10px] font-semibold tracking-wider text-muted-foreground">NSH</Text>
              </If>
              <Text class={`font-semibold text-foreground ${desktopRail() ? "text-[15px]" : "text-xl"}`} style={{ numberOfLines: 1 }}>
                {shortBrand() ? "NSH" : title()}
              </Text>
            </View>
          </View>
          <If when={!nativeMobile}>
            <If when={desktopRail()} else={
              <View class={`flex-wrap gap-2 ${narrow() ? "flex-row" : "flex-col"}`}>
                {primaryNavigation(false)}
                {secondaryNavigation(false)}
              </View>
            }>
              <View class="flex-1 gap-1 pt-3">
                {primaryNavigation(true)}
              </View>
              <View class="gap-1 border-t border-sidebar-border pt-3">
                {secondaryNavigation(true)}
                <If when={!COMPACT_SIDEBAR}>
                  <SidebarToggle label={t(collapsed() ? "expand" : "collapse", { locale: language() })} onPress={() => void toggleSidebar()} />
                </If>
              </View>
            </If>
          </If>
        </View>
      </View>
      <View class={`min-h-0 flex-1 ${nativeMobile ? "pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]" : ""}`}>
        <Scroll
          class="min-h-0 flex-1"
          contentStyle={{
            padding: narrow() ? tokens.contentGap : tokens.contentPadding,
            gap: tokens.contentGap,
          }}
        >
          <If when={page() === "home"}>
            <HomeContent language={language()} title={title()} />
          </If>
          __DESKTOP_PANEL__
          <If when={page() === "settings"}>
            <View class="w-full max-w-[760px] self-center gap-6">
              <View class="gap-2">
                <Text class="text-xl font-semibold text-foreground">{t("settings", { locale: language() })}</Text>
                <Text class="text-sm leading-6 text-muted-foreground">{t("settings_description", { locale: language() })}</Text>
              </View>
              <SettingsSection title={t("language", { locale: language() })} description={t("language_description", { locale: language() })}>
                <ChoiceGroup
                  groupLabel={t("language", { locale: language() })}
                  options={[{ value: "zh", label: "中文" }, { value: "en", label: "English" }]}
                  value={language()}
                  onChange={(next) => { void saveLanguage(next); }}
                />
              </SettingsSection>
              <SettingsSection title={t("appearance", { locale: language() })} description={t("appearance_description", { locale: language() })}>
                <ChoiceGroup
                  groupLabel={t("appearance", { locale: language() })}
                  options={[
                    { value: "system", label: t("system", { locale: language() }) },
                    { value: "light", label: t("light", { locale: language() }) },
                    { value: "dark", label: t("dark", { locale: language() }) },
                  ]}
                  value={appearance()}
                  onChange={(next) => { void saveAppearance(next); }}
                />
              </SettingsSection>
            </View>
          </If>
          __ABOUT_PAGE__
          __SPONSOR_PAGE__
          <If when={Boolean(error())}>
            <Text class="text-sm text-destructive">{error()}</Text>
          </If>
        </Scroll>
      </View>
      <If when={nativeMobile}>
        <View
          testID="mobile-bottom-nav"
          class="border-t border-border bg-card pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]"
        >
          <View class="flex-row gap-2 px-3.5 py-2">
            <MobileTabItem label={t("home", { locale: language() })} selected={page() === "home"} onPress={() => page.set("home")} />
            <MobileTabItem label={t("settings", { locale: language() })} selected={page() === "settings"} onPress={() => page.set("settings")} />
          </View>
        </View>
      </If>
    </View>
  );
}

mount(App);
