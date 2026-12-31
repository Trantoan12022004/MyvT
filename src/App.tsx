import React, { useEffect, useState } from 'react';
import { BottomTabBar } from '@/base';
import { SessionProvider, useSession } from '@/context/SessionContext';
import { SpotsProvider, useSpots } from '@/context/SpotsContext';
import { useGeolocation } from '@/hooks/useGeolocation';
import { AddTikTokModal } from '@/screens/AddTikTokModal';
import { DiaryScreen } from '@/screens/DiaryScreen';
import { HomeScreen } from '@/screens/HomeScreen';
import { MapScreen } from '@/screens/MapScreen';
import { RandomizerScreen } from '@/screens/RandomizerScreen';
import { RoomGateScreen } from '@/screens/RoomGateScreen';
import { SpotDetailScreen } from '@/screens/SpotDetailScreen';
import { Spot, TabKey } from '@/types/models';

// Khung điều hướng toàn bộ 6 màn hình của MyvT sau khi qua cổng mã phòng
const MainApp: React.FC = () => {
  const { session } = useSession();
  const { spots } = useSpots();
  const { coords, locationLabel, status: gpsStatus, locate } = useGeolocation();

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState<Spot | null>(null);
  const [prefillTikTokUrl, setPrefillTikTokUrl] = useState('');

  // Nhận link TikTok chia sẻ trực tiếp từ nút Share (Web Share Target trên Android PWA & Phím tắt trên iOS)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const combined = [
      params.get('sharedUrl') || '',
      params.get('url') || '',
      params.get('text') || '',
      params.get('title') || '',
    ].join(' ');

    const match = combined.match(/https?:\/\/(?:[\w-]+\.)?tiktok\.com\/[^\s]+/i);
    if (match) {
      setPrefillTikTokUrl(match[0]);
      setEditingSpot(null);
      setIsAddModalOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (params.has('share')) {
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  if (!session) {
    return <RoomGateScreen />;
  }

  const selectedSpot = selectedSpotId
    ? spots.find((item) => item.id === selectedSpotId) ?? null
    : null;

  const handleOpenAdd = (tiktokUrl = '') => {
    setEditingSpot(null);
    setPrefillTikTokUrl(tiktokUrl);
    setIsAddModalOpen(true);
  };

  const handleOpenEdit = (spot: Spot) => {
    setEditingSpot(spot);
    setPrefillTikTokUrl('');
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
              onOpenAddWithUrl={(url) => handleOpenAdd(url ?? '')}
            />
          )}

          {activeTab === 'random' && (
            <RandomizerScreen
              userCoords={coords}
              locationLabel={locationLabel}
              gpsStatus={gpsStatus}
              onLocate={() => void locate()}
              onOpenDetail={(spot) => setSelectedSpotId(spot.id)}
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
        initialTikTokUrl={prefillTikTokUrl}
        userCoords={coords}
        onRequestLocate={locate}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingSpot(null);
          setPrefillTikTokUrl('');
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
