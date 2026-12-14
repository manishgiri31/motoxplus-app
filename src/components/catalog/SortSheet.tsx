import Feather from '@expo/vector-icons/Feather';
import { StyleSheet } from 'react-native';

import { Button } from '@/src/components/ui/Button';
import { GroupedList } from '@/src/components/ui/GroupedList';
import { CheckRow } from '@/src/components/ui/SelectRows';
import { Sheet } from '@/src/components/ui/Sheet';
import { PRODUCT_SORT_OPTIONS, type ProductSortOption } from '@/utils/sortProducts';

export interface SortSheetProps {
  visible: boolean;
  value: ProductSortOption;
  onChange: (next: ProductSortOption) => void;
  onClose: () => void;
}

export function SortSheet({ visible, value, onChange, onClose }: SortSheetProps) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Sort spare parts"
      detents={[0.55, 0.85]}
      scrollable
      footer={<Button label="Done" variant="primary" fullWidth onPress={onClose} />}
    >
      <GroupedList>
        {PRODUCT_SORT_OPTIONS.map((opt) => (
          <CheckRow
            key={opt.value}
            title={opt.label}
            selected={value === opt.value}
            onPress={() => {
              onChange(opt.value);
              onClose();
            }}
          />
        ))}
      </GroupedList>
    </Sheet>
  );
}

export function SortIcon({ color }: { color: string }) {
  return <Feather name="arrow-up-right" size={14} color={color} style={styles.icon} />;
}

const styles = StyleSheet.create({
  icon: { transform: [{ rotate: '45deg' }] },
});
