import { theme } from 'antd';

const colors = [
  'magenta',
  'red',
  'volcano',
  'orange',
  'gold',
  'lime',
  'green',
  'cyan',
  'blue',
  'geekblue',
  'purple',
] as const;

/** An antd preset color name for a person, the same each time */
export const getColorByName = (name: string): string => {
  const sum = name.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return colors[sum % colors.length];
};

const token = theme.getDesignToken() as unknown as Record<string, string>;

/**
 * The light tint and the deep shade of a preset color, for a background and
 * its text. antd's tags pair the same two shades.
 */
export const getPastelColor = (
  color: string,
): { background: string; color: string } => ({
  background: token[`${color}2`],
  color: token[`${color}7`],
});
