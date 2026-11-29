import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {strings} from '../strings';
import {useTheme} from '../theme/ThemeProvider';
import {scrim} from '../theme/tokens';

type Props = {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  testID?: string;
};

/** Bottom sheet: one of the two elevated objects in the product. */
export function Sheet({visible, onClose, children, testID}: Props) {
  const {colors, metrics} = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}>
      {/* A sheet sits at the bottom of the screen, exactly where the
          keyboard opens. This lifts it above the keyboard, so a field in
          it stays in view while the user types. */}
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.root}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={strings.cancel}
          onPress={onClose}
          style={[StyleSheet.absoluteFill, {backgroundColor: scrim}]}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          style={{
            maxHeight: '90%',
            backgroundColor: colors.surface,
            borderTopLeftRadius: metrics.radiusCard,
            borderTopRightRadius: metrics.radiusCard,
            paddingBottom: insets.bottom + 20,
          }}>
          <View style={[styles.handle, {backgroundColor: colors.hairline}]} />
          <ScrollView
            // A button in the sheet works on the first tap, keyboard open or not.
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{paddingHorizontal: metrics.screenPadding}}>
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {flex: 1, justifyContent: 'flex-end'},
  handle: {
    alignSelf: 'center',
    width: 32,
    height: 4,
    borderRadius: 2,
    marginTop: 8,
    marginBottom: 16,
  },
});
