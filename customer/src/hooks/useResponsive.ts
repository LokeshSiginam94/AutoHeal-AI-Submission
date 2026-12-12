import { useWindowDimensions, Platform } from "react-native";
import { breakpoints, layout } from "../theme";

export function useResponsive() {
  const { width, height, fontScale } = useWindowDimensions();

  const isWeb = Platform.OS === "web";
  const isAndroid = Platform.OS === "android";
  const isIOS = Platform.OS === "ios";

  const isMobile = width < breakpoints.tablet;

  const isTablet =
    width >= breakpoints.tablet &&
    width < breakpoints.laptop;

  const isLaptop =
    width >= breakpoints.laptop &&
    width < breakpoints.desktop;

  const isDesktop = width >= breakpoints.desktop;
  const isWide = width >= breakpoints.wide;

  const isCompact = width < breakpoints.mobile;
  const isLandscape = width > height;

  const horizontalPadding = isMobile
    ? layout.mobilePadding
    : isTablet
      ? layout.tabletPadding
      : layout.desktopPadding;

  const contentWidth = Math.min(
    width,
    layout.maxContentWidth
  );

  const availableWidth = Math.max(
    0,
    contentWidth - horizontalPadding * 2
  );

  const productColumns = isCompact
    ? 2
    : isMobile
      ? 2
      : isTablet
        ? 3
        : isDesktop
          ? 4
          : 3;

  const productGap = isMobile
    ? layout.mobileProductGridGap
    : layout.productGridGap;

  const productCardWidth = Math.max(
    0,
    (availableWidth -
      productGap * (productColumns - 1)) /
      productColumns
  );

  const sectionGap = isMobile
    ? layout.mobileSectionGap
    : layout.sectionGap;

  const headerHeight = isMobile
    ? layout.mobileHeaderHeight
    : layout.headerHeight;

  return {
    width,
    height,
    fontScale,

    isWeb,
    isAndroid,
    isIOS,

    isMobile,
    isTablet,
    isLaptop,
    isDesktop,
    isWide,
    isCompact,
    isLandscape,

    horizontalPadding,
    contentWidth,
    availableWidth,

    productColumns,
    productGap,
    productCardWidth,

    sectionGap,
    headerHeight,

    showDesktopNavigation: width >= breakpoints.laptop,
    showMobileNavigation: width < breakpoints.laptop,
  };
}

export type ResponsiveLayout = ReturnType<
  typeof useResponsive
>;

export default useResponsive;