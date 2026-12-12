import React, {
  useState,
  forwardRef,
} from "react";

import {
  View,
  TextInput,
  Pressable,
  StyleSheet,
  type TextInputProps,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppText from "./AppText";

import {
  colors,
  radius,
  spacing,
  fontFamily,
} from "../../theme";

type IconName =
  React.ComponentProps<typeof Ionicons>["name"];

interface InputProps extends TextInputProps {
  label?: string;
  error?: string;
  helperText?: string;
  required?: boolean;

  leftIcon?: IconName | React.ReactElement;

  containerStyle?: React.ComponentProps<
    typeof View
  >["style"];
}

const Input = forwardRef<TextInput, InputProps>(
  function Input(
    {
      label,
      error,
      helperText,
      required = false,
      leftIcon,
      containerStyle,
      secureTextEntry = false,
      editable = true,
      style,
      onFocus,
      onBlur,
      ...props
    },
    ref
  ) {
    const [focused, setFocused] =
      useState(false);

    const [
      passwordVisible,
      setPasswordVisible,
    ] = useState(false);

    const borderColor = error
      ? colors.status.error
      : focused
        ? colors.border.focus
        : colors.border.default;

    const iconColor = focused
      ? colors.brand.secondary
      : colors.text.muted;

    function renderLeftIcon() {
      if (!leftIcon) {
        return null;
      }

      if (typeof leftIcon === "string") {
        return (
          <Ionicons
            name={leftIcon}
            size={20}
            color={iconColor}
          />
        );
      }

      if (React.isValidElement(leftIcon)) {
        return leftIcon;
      }

      return null;
    }

    return (
      <View
        style={[
          styles.container,
          containerStyle,
        ]}
      >
        {label && (
          <View style={styles.labelRow}>
            <AppText variant="label">
              {label}
            </AppText>

            {required && (
              <AppText
                color={colors.status.error}
              >
                *
              </AppText>
            )}
          </View>
        )}

        <View
          style={[
            styles.inputWrapper,
            { borderColor },
            focused && styles.focused,
            !editable && styles.disabled,
          ]}
        >
          {leftIcon && (
            <View style={styles.iconContainer}>
              {renderLeftIcon()}
            </View>
          )}

          <TextInput
            {...props}
            ref={ref}
            editable={editable}
            accessibilityLabel={
              props.accessibilityLabel ?? label
            }
            placeholderTextColor={
              colors.text.muted
            }
            selectionColor={
              colors.brand.secondary
            }
            secureTextEntry={
              secureTextEntry &&
              !passwordVisible
            }
            onFocus={(event) => {
              setFocused(true);
              onFocus?.(event);
            }}
            onBlur={(event) => {
              setFocused(false);
              onBlur?.(event);
            }}
            style={[
              styles.input,
              style,
            ]}
          />

          {secureTextEntry && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={
                passwordVisible
                  ? "Hide password"
                  : "Show password"
              }
              accessibilityState={{
                disabled: !editable,
              }}
              disabled={!editable}
              hitSlop={10}
              style={styles.passwordButton}
              onPress={() =>
                setPasswordVisible(
                  (previous) => !previous
                )
              }
            >
              <Ionicons
                name={
                  passwordVisible
                    ? "eye-off-outline"
                    : "eye-outline"
                }
                size={21}
                color={colors.text.secondary}
              />
            </Pressable>
          )}
        </View>

        {error ? (
          <View style={styles.errorRow}>
            <Ionicons
              name="alert-circle-outline"
              size={15}
              color={colors.status.error}
            />

            <AppText
              variant="bodySmall"
              color={colors.status.error}
              accessibilityLiveRegion="polite"
              style={styles.errorText}
            >
              {error}
            </AppText>
          </View>
        ) : helperText ? (
          <AppText
            variant="bodySmall"
            muted
          >
            {helperText}
          </AppText>
        ) : null}
      </View>
    );
  }
);

Input.displayName = "Input";

const styles = StyleSheet.create({
  container: {
    width: "100%",
    minWidth: 0,
    gap: spacing.sm,
  },

  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 52,
    minWidth: 0,
    borderWidth: 1,
    borderRadius: radius.lg,
    backgroundColor:
      colors.background.primary,
    paddingHorizontal: spacing.base,
    gap: spacing.md,
  },

  iconContainer: {
    width: 22,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },

  input: {
    flex: 1,
    minWidth: 0,
    minHeight: 50,
    fontFamily: fontFamily.regular,
    fontSize: 14,
    color: colors.text.primary,
    paddingVertical: spacing.md,
  },

  passwordButton: {
    width: 28,
    height: 36,
    flexShrink: 0,
    alignItems: "center",
    justifyContent: "center",
  },

  focused: {
    backgroundColor: colors.brand.light,
  },

  disabled: {
    backgroundColor:
      colors.background.tertiary,
    opacity: 0.65,
  },

  errorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xs,
  },

  errorText: {
    flex: 1,
    minWidth: 0,
  },
});

export default Input;
export { Input };
export type { InputProps };