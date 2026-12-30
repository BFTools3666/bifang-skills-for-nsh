/** Render conditional local sponsor media and copy as a Mixed-mode TSX page. */
export function renderNshSponsor(profile) {
  const images = [
    ...profile.sponsor.tiers.map((tier, index) => ({ path: tier.image, variable: `tierImage${index}` })),
    ...profile.sponsor.payments.map((payment, index) => ({ path: payment.image, variable: `paymentImage${index}` })),
    { path: profile.sponsor.background, variable: 'backgroundImage' },
  ];
  const imports = images.map(({ path, variable }) => `import ${variable} from ${JSON.stringify(`./assets/${path}`)};`).join('\n');
  const tiers = profile.sponsor.tiers.map((tier, index) => {
    const benefits = tier.benefits.map((item, benefitIndex) => ({
      id: `${index}-${benefitIndex}`,
      keys: [item.mainKey, item.noteKey].filter(Boolean),
    }));
    return `{ id: ${JSON.stringify(tier.nameKey)}, image: tierImage${index}, name: ${JSON.stringify(tier.nameKey)}, alt: ${JSON.stringify(tier.imageAltKey)}, price: ${JSON.stringify(`${tier.currencyCode} ${tier.price}`)}, benefits: ${JSON.stringify(benefits)} }`;
  }).join(',\n  ');
  const payments = profile.sponsor.payments.map((payment, index) => `{ id: ${JSON.stringify(payment.altKey)}, image: paymentImage${index}, alt: ${JSON.stringify(payment.altKey)} }`).join(',\n  ');
  return `import { Image, Text, View, type ImageAsset } from "nsh";
import { t, type LocaleTag } from "nsh/i18n";
import { tokens } from ${JSON.stringify('./tokens')};
${imports}

type SponsorKey = Parameters<typeof t>[0];

interface SponsorBenefit {
  readonly id: string;
  readonly keys: readonly SponsorKey[];
}

interface SponsorTier {
  readonly id: string;
  readonly image: ImageAsset;
  readonly name: SponsorKey;
  readonly alt: SponsorKey;
  readonly price: string;
  readonly benefits: readonly SponsorBenefit[];
}

interface SponsorPayment {
  readonly id: string;
  readonly image: ImageAsset;
  readonly alt: SponsorKey;
}

const tiers: readonly SponsorTier[] = [
  ${tiers}
];
const payments: readonly SponsorPayment[] = [
  ${payments}
];

function Benefit(props: { text: string }) {
  const heading = () => props.text.split("\\n")[0];
  const details = () => props.text.split("\\n").slice(1);
  return (
    <View class="gap-1">
      <View class="flex-row items-start gap-2">
        <View class="mt-1.5 h-2 w-2 rounded-full bg-primary" />
        <Text class="flex-1 text-sm font-semibold text-card-foreground">{heading()}</Text>
      </View>
      <If when={details().length > 0}>
        <Text class="ml-4 text-sm text-muted-foreground">{details().join("\\n")}</Text>
      </If>
    </View>
  );
}

function TierCard(props: { tier: SponsorTier; language: LocaleTag; width: number }) {
  const tier = props.tier;
  return (
    <View class="gap-4 rounded-xl border border-border bg-card p-5" style={{ width: props.width }}>
      <View class="flex-row items-center gap-4">
        <Image src={tier.image} accessibilityLabel={t(tier.alt, { locale: props.language })} class="h-[88px] w-[88px] rounded-(--radius)" style={{ objectFit: "contain" }} />
        <View class="min-w-0 flex-1 gap-1">
          <Text class="text-sm font-semibold text-primary">{t(tier.name, { locale: props.language })}</Text>
          <Text class="text-[28px] font-semibold text-card-foreground">{tier.price}</Text>
        </View>
      </View>
      <View class="gap-3">
        <Each of={tier.benefits} key={(benefit) => benefit.id}>
          {(benefit) => <Benefit text={benefit().keys.map(key => t(key, { locale: props.language })).join("\\n")} />}
        </Each>
      </View>
    </View>
  );
}

/** Bundled illustrations and payment codes remain informational; no tier starts a payment. */
export function SponsorPage(props: { language: LocaleTag; availableWidth: number }) {
  const labels = () => ({
    title: t("sponsor.title", { locale: props.language }), subtitle: t("sponsor.subtitle_no_service", { locale: props.language }),
    message: t("sponsor.sponsor_message", { locale: props.language }), payment: t("sponsor.payment_instructions", { locale: props.language }),
  });
  const width = () => Math.min(tokens.sponsorMaxWidth, props.availableWidth);
  const columns = () => width() >= tokens.sponsorCardMinWidth * 3 + tokens.contentGap * 2
    ? 3
    : width() >= tokens.sponsorCardMinWidth * 2 + tokens.contentGap ? 2 : 1;
  const cardWidth = () => Math.floor((width() - tokens.contentGap * (columns() - 1)) / columns());
  const paymentImageSize = () => Math.min(
    tokens.sponsorPaymentImage,
    Math.max(tokens.sponsorIllustration, (width() - tokens.sponsorCardPadding * 2 - tokens.contentGap) / 2),
  );
  const widePayment = () => width() >= tokens.sponsorCardMinWidth * 2 + tokens.sponsorPaymentImage + tokens.sponsorCardPadding * 2;
  return (
    <View class="self-center gap-6" style={{ width: width() }}>
      <View class="items-center gap-2 overflow-hidden rounded-xl border border-border bg-card p-5">
        <Image src={backgroundImage} class="pointer-events-none absolute inset-0 opacity-[0.12]" style={{ objectFit: "cover" }} />
        <Text class="text-center text-xl font-semibold text-primary">{labels().title}</Text>
        <Text class="text-center text-sm text-muted-foreground">{labels().subtitle}</Text>
        <Text class="text-center text-sm text-card-foreground">{labels().message}</Text>
      </View>
      <View class="flex-row flex-wrap items-stretch gap-4">
        <Each of={tiers} key={(tier) => tier.id}>
          {(tier) => <TierCard tier={tier()} language={props.language} width={cardWidth()} />}
        </Each>
      </View>
      <View class={\`gap-6 rounded-xl border border-border bg-card p-5 \${widePayment() ? "flex-row" : "flex-col"}\`}>
        <Text class={\`text-sm font-semibold text-card-foreground \${widePayment() ? "flex-1" : ""}\`}>{labels().payment}</Text>
        <View class="flex-row flex-wrap gap-4">
          <Each of={payments} key={(payment) => payment.id}>
            {(payment) => (
              <View class="gap-2" style={{ width: paymentImageSize() }}>
                <Text class="text-center text-sm text-muted-foreground">{t(payment().alt, { locale: props.language })}</Text>
                <Image src={payment().image} accessibilityLabel={t(payment().alt, { locale: props.language })} style={{ width: paymentImageSize(), height: paymentImageSize(), objectFit: "contain" }} />
              </View>
            )}
          </Each>
        </View>
      </View>
    </View>
  );
}
`;
}
