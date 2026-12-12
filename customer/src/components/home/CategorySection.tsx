import React, { useState } from "react";
import {
  View,
  StyleSheet,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";
import Button from "../common/Button";
import CategoryCard from "./CategoryCard";

import { CATEGORIES_WITH_COUNTS } from "../../constants/categories";
import { useResponsive } from "../../hooks/useResponsive";

import {
  colors,
  spacing,
} from "../../theme";

import type { Category } from "../../types/product";

interface CategorySectionProps {
  onCategoryPress: (category: Category) => void;
  onViewAll?: () => void;
}

export default function CategorySection({
  onCategoryPress,
  onViewAll,
}: CategorySectionProps) {
  const { width, isMobile } = useResponsive();

  const [sectionWidth, setSectionWidth] = useState(0);

  const columns =
    width >= 1280
      ? 6
      : width >= 768
        ? 3
        : 2;

  const gap = isMobile
    ? spacing.md
    : spacing.base;

  const cardWidth = Math.max(
    0,
    (sectionWidth - gap * (columns - 1)) / columns
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.heading}>
          <View style={styles.eyebrow}>
            <View style={styles.indicator} />

            <AppText
              variant="overline"
              color={colors.brand.secondary}
            >
              FIND YOUR EVERYDAY
            </AppText>
          </View>

          <AppText
            variant={isMobile ? "h2" : "h1"}
            accessibilityRole="header"
          >
            Shop by category
          </AppText>

          <AppText variant="body" muted>
            Discover thoughtfully selected essentials
            for every part of your life.
          </AppText>
        </View>

        {onViewAll && (
          <Button
            title="Explore all"
            variant="outline"
            size="sm"
            onPress={onViewAll}
            rightIcon={
              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.brand.secondary}
              />
            }
          />
        )}
      </View>

      <View
        style={[
          styles.grid,
          { gap },
        ]}
        onLayout={(event) => {
          setSectionWidth(
            event.nativeEvent.layout.width
          );
        }}
      >
        {sectionWidth > 0 &&
          CATEGORIES_WITH_COUNTS.map((category) => (
            <CategoryCard
              key={category.id}
              category={category}
              productCount={category.productCount}
              onPress={onCategoryPress}
              style={{
                width: cardWidth,
              }}
            />
          ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    gap: spacing.xl,
  },

  header: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: spacing.base,
  },

  heading: {
    flex: 1,
    minWidth: 220,
    gap: spacing.sm,
  },

  eyebrow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
  },

  indicator: {
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.brand.secondary,
  },

  grid: {
    width: "100%",
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "stretch",
  },
});

export { CategorySection };
export type { CategorySectionProps };