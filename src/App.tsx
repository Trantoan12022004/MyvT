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
  const { coords, locationLabel, status: gpsStatus, locate } = useGeolocation(session?.roomKey);

  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [selectedSpotId, setSelectedSpotId] = useState<string | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [editingSpot, setEditingSpot] = useState<Spot | null>(null);
  const [prefillTikTokUrl, setPrefillTikTokUrl] = useState('');

  // Hỗ trợ nhận link chia sẻ từ Web Share Target (?sharedUrl=...) và Android Share Intent (TikTok -> MyvT)
  useEffect(() => {
    const openFromSharedText = (rawText: string) => {
      const match = rawText.match(/https?:\/\/(?:[\w-]+\.)?tiktok\.com\/[^\s]+/i);
      if (!match) return;
      setPrefillTikTokUrl(match[0]);
      setEditingSpot(null);
      setIsAddModalOpen(true);
    };

    // 1. Kiểm tra query params trên trình duyệt / PWA
    const params = new URLSearchParams(window.location.search);
    const queryShared = params.get('sharedUrl') || params.get('url') || params.get('text') || '';
    if (queryShared) {
      openFromSharedText(queryShared);
      window.history.replaceState({}, '', window.location.pathname);
    }

    // 2. Kiểm tra dữ liệu Share Intent khi app Android vừa khởi động lạnh (cold start)
    const win = window as Window & { __MYVT_PENDING_SHARE__?: string };
    if (win.__MYVT_PENDING_SHARE__) {
      openFromSharedText(win.__MYVT_PENDING_SHARE__);
      delete win.__MYVT_PENDING_SHARE__;
    }

    // 3. Lắng nghe Share Intent khi app Android đang chạy nền
    const handleNativeShare = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      if (typeof detail === 'string') {
        openFromSharedText(detail);
      }
    };

    window.addEventListener('myvt-shared-text', handleNativeShare);
    return () => window.removeEventListener('myvt-shared-text', handleNativeShare);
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
