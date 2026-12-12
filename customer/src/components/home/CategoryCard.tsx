import React, { useState } from "react";
import {
  View,
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewStyle,
} from "react-native";

import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";

import AppText from "../common/AppText";

import type { Category } from "../../types/product";
import { CATEGORY_COLORS } from "../../constants/categories";
import { colors, spacing, radius } from "../../theme";

interface CategoryCardProps {
  category: Category;
  productCount?: number;
  onPress: (category: Category) => void;
  style?: StyleProp<ViewStyle>;
}

export default function CategoryCard({
  category,
  productCount,
  onPress,
  style,
}: CategoryCardProps) {
  const [hovered, setHovered] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);

  const backgroundColor =
    CATEGORY_COLORS[category.id];

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Shop ${category.name}`}
      onPress={() => onPress(category)}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor },
        hovered && styles.hovered,
        pressed && styles.pressed,
        style,
      ]}
    >
      <View style={styles.imageContainer}>
        {!imageFailed && category.imageUrl ? (
          <Image
            source={{ uri: category.imageUrl }}
            style={styles.image}
            contentFit="cover"
            transition={250}
            onError={() => setImageFailed(true)}
            accessibilityLabel={category.name}
          />
        ) : (
          <View style={styles.placeholder}>
            <Ionicons
              name={
                category.icon as React.ComponentProps<
                  typeof Ionicons
                >["name"]
              }
              size={48}
              color={colors.brand.secondary}
            />
          </View>
        )}
      </View>

      <View style={styles.content}>
        <View style={styles.textContainer}>
          <AppText
            variant="h4"
            numberOfLines={2}
            style={styles.title}
          >
            {category.name}
          </AppText>

          {productCount !== undefined && (
            <AppText variant="bodySmall" muted>
              {productCount}{" "}
              {productCount === 1 ? "product" : "products"}
            </AppText>
          )}
        </View>

        <View
          style={[
            styles.arrow,
            hovered && styles.arrowHovered,
          ]}
        >
          <Ionicons
            name="arrow-forward"
            size={18}
            color={
              hovered
                ? colors.neutral.white
                : colors.brand.primary
            }
          />
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "transparent",
  },

  imageContainer: {
    width: "100%",
    aspectRatio: 1.25,
    overflow: "hidden",
  },

  image: {
    width: "100%",
    height: "100%",
  },

  placeholder: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },

  content: {
    padding: spacing.base,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.sm,
    minHeight: 84,
  },

  textContainer: {
    flex: 1,
    gap: spacing.xs,
  },

  title: {
    fontSize: 15,
    lineHeight: 21,
  },

  arrow: {
    width: 36,
    height: 36,
    borderRadius: radius.full,
    backgroundColor: "rgba(255, 255, 255, 0.8)",
    alignItems: "center",
    justifyContent: "center",
  },

  arrowHovered: {
    backgroundColor: colors.brand.primary,
  },

  hovered: {
    borderColor: colors.brand.secondary,
  },

  pressed: {
    opacity: 0.85,
    transform: [{ scale: 0.98 }],
  },
});

export { CategoryCard };
export type { CategoryCardProps };