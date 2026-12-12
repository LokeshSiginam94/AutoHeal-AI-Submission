import React from "react";
import {
  View,
  Text,
  Image,
  useWindowDimensions,
} from "react-native";

interface LogoProps {
  size?: number;
  variant?: "light" | "dark";
  iconOnly?: boolean;
  showTagline?: boolean;
}

export default function Logo({
  size = 44,
  variant = "light",
  iconOnly = false,
  showTagline = false,
}: LogoProps) {
  const { width } = useWindowDimensions();

  const compact = width < 600;

  const logoHeight = compact
    ? Math.max(size, 38)
    : Math.max(size, 54);

  const logoWidth = Math.min(
    logoHeight * 4.8,
    compact ? 180 : 290
  );

  return (
    <View
      accessible
      accessibilityLabel="AutoHeal.ai"
      style={{
        alignSelf: "flex-start",
        justifyContent: "center",
      }}
    >
      {iconOnly ? (
        <Image
          source={require("../../../assets/branding/autoheal-icon.png")}
          style={{
            width: size,
            height: size,
            borderRadius: size * 0.2,
          }}
          resizeMode="contain"
        />
      ) : variant === "dark" ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 10,
          }}
        >
          <Image
            source={require("../../../assets/branding/autoheal-icon.png")}
            style={{
              width: size,
              height: size,
              borderRadius: size * 0.2,
            }}
            resizeMode="contain"
          />

          <Text
            style={{
              fontSize: size * 0.52,
              fontWeight: "800",
              color: "#FFFFFF",
            }}
          >
            AutoHeal
            <Text style={{ color: "#00D8A0" }}>
              .ai
            </Text>
          </Text>
        </View>
      ) : (
        <Image
          source={require("../../../assets/branding/autoheal-logo.png")}
          style={{
            width: logoWidth,
            height: logoHeight,
          }}
          resizeMode="contain"
        />
      )}

      {!iconOnly && showTagline && (
        <Text
          style={{
            fontSize: 9,
            fontWeight: "600",
            letterSpacing: 0.7,
            color:
              variant === "dark"
                ? "#CBD5E1"
                : "#475569",
          }}
        >
          SHOP WITHOUT INTERRUPTIONS
        </Text>
      )}
    </View>
  );
}
