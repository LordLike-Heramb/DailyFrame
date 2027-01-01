import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { Pressable, Text } from 'react-native';

import { useThemeTokens } from '@/design-system/hooks/useThemeTokens';

interface Props {
  readonly mode: 'date' | 'time';
  /** YYYY-MM-DD for dates, HH:MM for times. */
  readonly value: string;
  readonly onChange: (value: string) => void;
}

const pad = (n: number) => String(n).padStart(2, '0');

function toDate(mode: Props['mode'], value: string): Date {
  const parts = value.split(mode === 'date' ? '-' : ':').map(Number);
  const [a = 0, b = 0, c = 1] = parts;
  const date = mode === 'date' ? new Date(a, b - 1, c) : new Date(2000, 0, 1, a, b);
  return Number.isNaN(date.getTime()) ? new Date() : date;
}

export function PickerField({ mode, value, onChange }: Props) {
  const { colors, radius, typography } = useThemeTokens();
  const open = () =>
    DateTimePickerAndroid.open({
      mode,
      value: toDate(mode, value),
      is24Hour: true,
      maximumDate: mode === 'date' ? new Date() : undefined,
      onChange: (event, date) => {
        if (event.type !== 'set' || !date) return;
        onChange(
          mode === 'date'
            ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
            : `${pad(date.getHours())}:${pad(date.getMinutes())}`,
        );
      },
    });

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Choose ${mode}, now ${value}`}
      onPress={open}
      style={{
        minHeight: 48,
        minWidth: 80,
        justifyContent: 'center',
        paddingHorizontal: 12,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.control,
      }}
    >
      <Text style={[typography.body, { color: colors.textPrimary }]}>{value}</Text>
    </Pressable>
  );
}
