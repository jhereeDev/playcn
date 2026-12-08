// Reanimated 4 needs a UI thread that Jest does not have. The tests check the components' timing and state,
// not their animation, so a small stand-in is enough: shared values hold their target, animated views are views.
jest.mock('react-native-reanimated', () => {
  const React = require('react');
  const { View, Text } = require('react-native');
  const sv = (v) => {
    let value = v;
    return { get: () => value, set: (n) => { value = typeof n === 'function' ? n(value) : n; }, value };
  };
  const chain = new Proxy(function () {}, { get: () => () => chain, apply: () => chain });
  const Animated = { View, Text, createAnimatedComponent: (C) => C };
  return {
    __esModule: true,
    default: Animated,
    ...Animated,
    useSharedValue: (v) => React.useRef(sv(v)).current,
    useAnimatedStyle: (fn) => fn(),
    withTiming: (to) => to,
    cancelAnimation: () => {},
    withSpring: (to) => to,
    withDelay: (_ms, a) => a,
    withSequence: (...a) => a[a.length - 1],
    withRepeat: (a) => a,
    Easing: { linear: (t) => t, quad: (t) => t * t, inOut: (f) => f },
    FadeIn: chain,
    ZoomIn: chain,
    FadeInDown: chain,
  };
});
