import { Button, createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core'
import buttonClasses from './Button.module.css'

// Dark only. The app's colours are named here once.
const colors = {
  bg: '#18191e',
  bar: '#1d1e24',
  surface: '#272a33',
  raised: '#323642',
  field: '#141519',
  line: '#353945',
  'line-strong': '#737a90',
  text: '#e6e9ef',
  muted: '#a2a6b2',
  accent: '#579dff',
  'accent-hover': '#85b8ff',
  'on-accent': '#071120',
  brand: '#6366e8',
  active: '#323650',
}

// Mantine wants ten shades, light to dark. 3 is the hover blue and 4 the accent.
const accent: MantineColorsTuple = [
  '#e8f1ff', '#cfe1ff', '#acceff', colors['accent-hover'], colors.accent,
  '#3d87ee', '#2f72d4', '#245cb0', '#1b478a', '#123264',
]

// Mantine's greys for dark mode: 0 is text, 2 dimmed text, 4 borders, 7 the page.
const dark: MantineColorsTuple = [
  colors.text, '#c5c9d3', colors.muted, colors['line-strong'], colors.line,
  colors.raised, colors.surface, colors.bg, colors.bar, colors.field,
]

// For delete buttons and errors. 4 is the filled red.
const red: MantineColorsTuple = [
  '#fff0f0', '#ffe0e0', '#ffc2c2', '#ffa9a9', '#ff8f8f',
  '#f57676', '#d95c60', '#a8545c', '#7a343b', '#33191c',
]

export const theme = createTheme({
  colors: { accent, dark, red },
  primaryColor: 'accent',
  primaryShade: 4,
  // Dark text on the accent, which white would not contrast with enough.
  autoContrast: true,
  black: colors['on-accent'],
  fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
  fontSmoothing: false,
  fontSizes: { md: '0.875rem' },
  lineHeights: { md: '1.5' },
  defaultRadius: '0.375rem',
  components: { Button: Button.extend({ classNames: buttonClasses }) },
})

// The old stylesheet reads these names (--bg and so on) until it is gone.
export const cssVariables: CSSVariablesResolver = () => ({
  variables: Object.fromEntries(Object.entries(colors).map(([name, value]) => [`--${name}`, value])),
  light: {},
  dark: {},
})
