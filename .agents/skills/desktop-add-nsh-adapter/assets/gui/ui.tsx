/** Styled UI foundations wrapping nsh/base with semantic theme tokens and native transitions. */
import { Text, View, type JSX } from "nsh";
import { Button as BaseButton, Radio, RadioGroup } from "nsh/base";

export function Button(props: {
  label: string;
  onPress: () => void;
  variant?: "default" | "subtle" | "ghost";
  selected?: boolean;
  expanded?: boolean;
  accessibilityLabel?: string;
}) {
  const surfaceClass = () => {
    if (props.variant === "ghost") {
      return "border-transparent bg-transparent hover:bg-sidebar-accent active:bg-accent";
    }
    if (props.variant === "subtle") {
      return "border-primary/40 bg-accent hover:bg-accent/80";
    }
    return "border-border bg-card hover:bg-sidebar-accent selected:border-primary/40 selected:bg-accent";
  };

  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      expanded={props.expanded}
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      class={`min-h-10 items-center justify-center rounded-(--radius) border px-3.5 py-2 transition duration-150 active:scale-[0.97] motion-reduce:active:scale-100 focus-visible:border-ring ${surfaceClass()}`}
    >
      <Text class="text-sm text-foreground">{props.label}</Text>
    </BaseButton>
  );
}

export function Card(props: { class?: string; children: JSX.Element }) {
  return (
    <View class={`w-full gap-3 rounded-xl border border-border bg-card p-5 ${props.class ?? ""}`}>
      {props.children}
    </View>
  );
}

export function ChoiceGroup<T extends string>(props: {
  groupLabel: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <RadioGroup
      axis="horizontal"
      accessibilityLabel={props.groupLabel}
      class="h-[42px] w-full max-w-[440px] flex-row rounded-xl border border-border bg-background p-0.5"
    >
      <Each of={props.options} key={(option) => option.value}>
        {(option) => (
          <Radio
            checked={props.value === option().value}
            onChange={() => props.onChange(option().value)}
            accessibilityLabel={`${props.groupLabel}: ${option().label}`}
            class="group flex-1 items-center justify-center rounded-(--radius) border border-transparent transition duration-150 checked:border-primary/40 checked:bg-accent focus-visible:border-ring"
          >
            <Text class="text-sm text-muted-foreground group-checked:font-semibold group-checked:text-foreground">
              {option().label}
            </Text>
          </Radio>
        )}
      </Each>
    </RadioGroup>
  );
}

export function NavItem(props: { label: string; onPress: () => void; selected: boolean; rail: boolean }) {
  if (!props.rail) {
    return <Button label={props.label} selected={props.selected} onPress={props.onPress} />;
  }
  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      accessibilityLabel={props.label}
      class="group min-h-[42px] flex-row items-center gap-2.5 rounded-(--radius) border border-transparent bg-transparent px-3 transition duration-150 hover:bg-sidebar-accent active:scale-[0.98] motion-reduce:active:scale-100 selected:border-primary/40 selected:bg-accent focus-visible:border-ring"
    >
      <View class="h-[18px] w-[3px] rounded-xs bg-transparent group-selected:bg-primary" />
      <Text class="flex-1 text-sm text-sidebar-foreground group-selected:font-semibold" style={{ numberOfLines: 1 }}>
        {props.label}
      </Text>
    </BaseButton>
  );
}

export function MobileTabItem(props: { label: string; onPress: () => void; selected: boolean }) {
  return (
    <BaseButton
      onPress={props.onPress}
      selected={props.selected}
      accessibilityLabel={props.label}
      class="group min-h-12 flex-1 items-center justify-center rounded-(--radius) border border-transparent bg-transparent px-3.5 py-2 transition duration-150 active:scale-[0.97] motion-reduce:active:scale-100 selected:border-primary/40 selected:bg-accent focus-visible:border-ring"
    >
      <Text class="text-sm text-foreground group-selected:font-semibold">{props.label}</Text>
    </BaseButton>
  );
}
