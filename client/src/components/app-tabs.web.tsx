import type { ReactNode } from "react";
import {
  TabList,
  TabListProps,
  Tabs,
  TabSlot,
  TabTrigger,
  TabTriggerSlotProps,
} from "expo-router/ui";
import { SymbolView } from "expo-symbols";
import { Pressable, StyleSheet, useColorScheme, View } from "react-native";

import { ExternalLink } from "./external-link";
import { ThemedText } from "./themed-text";
import { ThemedView } from "./themed-view";

import { Colors, MaxContentWidth, Spacing } from "@/constants/theme";

export default function AppTabs({
  loadingScreen,
  hideTabBar,
}: {
  loadingScreen: ReactNode;
  hideTabBar: boolean;
}) {
  return (
    <Tabs>
      {loadingScreen ?? <TabSlot style={{ height: "100%" }} />}
      <TabList asChild>
        <CustomTabList hideTabBar={hideTabBar}>
          <TabTrigger name="home" href="/" asChild>
            <TabButton>Главная</TabButton>
          </TabTrigger>

          <TabTrigger name="saved" href="/saved" asChild>
            <TabButton>Сохранённое</TabButton>
          </TabTrigger>

          {/* Photo -> recipes flow opens from the home screen */}
          <TabTrigger name="recipes" href="/recipes/preview" style={{ display: "none" }} />

          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton>Профиль</TabButton>
          </TabTrigger>

          {/* Auth screens: hidden triggers, only declare the routes */}
          {["login", "register", "forgot-password", "reset-password"].map((name) => (
            <TabTrigger
              key={name}
              name={name}
              href={`/${name}` as never}
              style={{ display: "none" }}
            />
          ))}
        </CustomTabList>
      </TabList>
    </Tabs>
  );
}

type TabButtonProps = Omit<TabTriggerSlotProps, "ref"> &
  Pick<React.ComponentProps<typeof Pressable>, "ref">;

export function TabButton({
  children,
  isFocused,
  ...props
}: TabButtonProps) {
  return (
    <Pressable {...props} style={({ pressed }) => pressed && styles.pressed}>
      <ThemedView
        type={isFocused ? "backgroundSelected" : "backgroundElement"}
        style={styles.tabButtonView}
      >
        <ThemedText
          type="small"
          themeColor={isFocused ? "text" : "textSecondary"}
        >
          {children}
        </ThemedText>
      </ThemedView>
    </Pressable>
  );
}

export function CustomTabList({ hideTabBar, ...props }: TabListProps & { hideTabBar?: boolean }) {
  const scheme = useColorScheme();
  const colors = Colors[scheme === "dark" ? "dark" : "light"];

  return (
    <View {...props} style={[styles.tabListContainer, hideTabBar && styles.hidden]}>
      <ThemedView type="backgroundElement" style={styles.innerContainer}>
        <ThemedText type="smallBold" style={styles.brandText}>
          Expo Starter
        </ThemedText>

        {props.children}

        <ExternalLink href="https://docs.expo.dev" asChild>
          <Pressable style={styles.externalPressable}>
            <ThemedText type="link">Docs</ThemedText>
            <SymbolView
              tintColor={colors.text}
              name={{ ios: "arrow.up.right.square", web: "link" }}
              size={12}
            />
          </Pressable>
        </ExternalLink>
      </ThemedView>
    </View>
  );
}

const styles = StyleSheet.create({
  hidden: { display: "none" },
  tabListContainer: {
    position: "absolute",
    width: "100%",
    padding: Spacing.three,
    justifyContent: "center",
    alignItems: "center",
    flexDirection: "row",
  },
  innerContainer: {
    paddingVertical: Spacing.two,
    paddingHorizontal: Spacing.five,
    borderRadius: Spacing.five,
    flexDirection: "row",
    alignItems: "center",
    flexGrow: 1,
    gap: Spacing.two,
    maxWidth: MaxContentWidth,
  },
  brandText: {
    marginRight: "auto",
  },
  pressed: {
    opacity: 0.7,
  },
  tabButtonView: {
    paddingVertical: Spacing.one,
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.three,
  },
  externalPressable: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: Spacing.one,
    marginLeft: Spacing.three,
  },
});
