import React, { useEffect, useState } from 'react';
import { BottomTabBar } from '@/base';
import { SessionProvider, useSession } from '@/context/SessionContext';
import { SpotsProvider, useSpots } from '@/context/SpotsContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { syncExistingPushSubscription } from '@/services/pushClient';
import { AddTikTokModal } from '@/screens/AddTikTokModal';
import { DiaryScreen } from '@/screens/DiaryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { MapScreen } from '@/screens/MapScreen';
import { RandomizerScreen } from '@/screens/RandomizerScreen';
import { RoomGateScreen } from '@/screens/RoomGateScreen';
import { SpotDetailScreen } from '@/screens/SpotDetailScreen';
import { Spot, SpotDomain, TabKey } from '@/types/models';

const ANY_HTTP_URL_REGEX = /https?:\/\/[^\s"'<>]+/i;

// Khung điều hướng toàn bộ các màn hình của MyvT v2 (Ăn uống + Đi chơi + Share Target đa nền tảng)
const MainApp: React.FC = () => {
  const { session } = useSession();
  const { spots } = useSpots();
  const { coords, locationLabel, status: gpsStatus, locate } = useGeolocation();

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState<Spot | null>(null);
  const [prefillUrl, setPrefillUrl] = useState('');
  const [defaultDomain, setDefaultDomain] = useState<SpotDomain>('food');

  // Nhận mọi link (TikTok, Threads, Facebook, Instagram, Maps...) chia sẻ trực tiếp qua nút Share
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const combined = [
      params.get('sharedUrl') || '',
      params.get('url') || '',
      params.get('text') || '',
      params.get('title') || '',
    ].join(' ');

    const match = combined.match(ANY_HTTP_URL_REGEX);
    if (match) {
      setPrefillUrl(match[0]);
      setEditingSpot(null);
      setIsAddModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (params.has('share')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  // Tự đồng bộ lại đăng ký thông báo đẩy lên D1 mỗi khi mở app để đảm bảo 2 máy luôn nhận được tin mới
  useEffect(() => {
    if (!session?.displayName) return;
    void syncExistingPushSubscription(session.displayName);
  }, [session?.displayName]);

  if (!session) {
    return <RoomGateScreen />;
  }

  const selectedSpot = selectedSpotId
    ? spots.find((item) => item.id === selectedSpotId) ?? null
    : null;

  const handleOpenAdd = (url = '', domain: SpotDomain = activeTab === 'random' ? 'hangout' : 'food') => {
    setEditingSpot(null);
    setDefaultDomain(domain);
    setPrefillUrl(url);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (spot: Spot) => {
    setEditingSpot(spot);
    setPrefillUrl('');
    setIsAddModalOpen(true);
  };

  return (
    <>
      {selectedSpot ? (
        <SpotDetailScreen
          spot={selectedSpot}
          userCoords={coords}
          onBack={() => setSelectedSpotId(null)}
          onEdit={handleOpenEdit}
        />
      ) : (
        <>
          {activeTab === 'home' && (
            <HomeScreen
              userCoords={coords}
              locationLabel={locationLabel}
              gpsStatus={gpsStatus}
              onLocate={() => void locate()}
              onSelectSpot={(spot) => setSelectedSpotId(spot.id)}
              onOpenAddWithUrl={(url) => handleOpenAdd(url ?? '', 'food')}
            />
          )}

          {activeTab === 'random' && (
            <RandomizerScreen
              userCoords={coords}
              locationLabel={locationLabel}
              gpsStatus={gpsStatus}
              onLocate={() => void locate()}
              onOpenDetail={(spot) => setSelectedSpotId(spot.id)}
              onOpenAddHangout={(url) => handleOpenAdd(url ?? '', 'hangout')}
            />
          )}

          {activeTab === 'map' && (
            <MapScreen
              userCoords={coords}
              locationLabel={locationLabel}
              gpsStatus={gpsStatus}
              onLocate={() => void locate()}
              onOpenDetail={(spot) => setSelectedSpotId(spot.id)}
            />
          )}

          {activeTab === 'diary' && (
            <DiaryScreen onOpenDetail={(spot) => setSelectedSpotId(spot.id)} />
          )}

          <BottomTabBar
            activeTab={activeTab}
            onSelectTab={setActiveTab}
            onPressAdd={() => handleOpenAdd('')}
          />
        </>
      )}

      <AddTikTokModal
        open={isAddModalOpen}
        initialSpot={editingSpot}
        initialTikTokUrl={prefillUrl}
        defaultDomain={defaultDomain}
        userCoords={coords}
        onRequestLocate={locate}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingSpot(null);
          setPrefillUrl('');
        }}
        onSaved={(saved) => {
          if (selectedSpotId) {
            setSelectedSpotId(saved.id);
          }
        }}
      />
    </>
  );
};

export const App: React.FC = () => {
  return (
    <SessionProvider>
      <SpotsProvider>
        <MainApp />
      </SpotsProvider>
    </SessionProvider>
  );
};

export default App;
