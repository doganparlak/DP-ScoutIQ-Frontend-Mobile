import { cleanImageUrl } from '@/utils/sportmonksImages';
import { useState, type ReactElement } from 'react';
import { Image, StyleSheet } from 'react-native';

export default function MatchCrest({ imageUrl, fallback, league = false, size = 17, testID, placeholder }: {
  imageUrl?: string | null;
  fallback?: string;
  league?: boolean;
  size?: number;
  testID?: string;
  placeholder?: ReactElement;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const uri = [cleanImageUrl(imageUrl), fallback].find(url => url && !failed.includes(url));
  if (!uri) return placeholder ?? null;

  return (
    <Image
      source={{ uri }}
      resizeMode="contain"
      accessible={false}
      testID={testID}
      style={[{ width: size, height: size }, league && styles.leaguePlate]}
      onError={() => setFailed(previous => [...previous, uri])}
    />
  );
}

const styles = StyleSheet.create({
  leaguePlate: { backgroundColor: '#F3F6F7', borderWidth: 1, borderColor: '#F3F6F7', borderRadius: 2 },
});
