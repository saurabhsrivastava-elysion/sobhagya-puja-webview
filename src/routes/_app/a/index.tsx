import { useQuery } from '@tanstack/react-query';
import { createFileRoute, useNavigate } from '@tanstack/react-router';

import { Level1Page, TopTabs } from '@/components/design/kit';
import { ChatList } from '@/features/chat/chat-list';
import { HomeTab } from '@/features/partner/home-tab';
import { PoojasTab } from '@/features/partner/poojas-tab';
import { partnerHomeSearch } from '@/features/puja/nav';
import { pujaQueries } from '@/features/puja/queries';

/**
 * Partner Level 1: one page, three tabs (Home | Chats | My Poojas). Switching tabs or days replaces
 * the URL, so this page adds no history; opening anything on it is the one Level 2 step.
 */
export const Route = createFileRoute('/_app/a/')({
  validateSearch: partnerHomeSearch,
  component: PartnerHome,
});

function PartnerHome() {
  const { tab = 'home', date } = Route.useSearch();
  const navigate = useNavigate({ from: '/a/' });
  const summary = useQuery(pujaQueries.partnerSummary()).data;

  return (
    <>
      <TopTabs
        label="Pooja sections"
        value={tab}
        onChange={(t) =>
          void navigate({ search: (s) => ({ ...s, tab: t === 'home' ? undefined : t }), replace: true })
        }
        tabs={[
          { id: 'home', label: 'Home', count: summary?.newRequests },
          { id: 'chats', label: 'Chats', count: summary?.unreadChats },
          { id: 'poojas', label: 'My Poojas' },
        ]}
      />
      <Level1Page className={tab === 'home' ? undefined : 'gap-6'}>
        {tab === 'home' && (
          <HomeTab
            date={date}
            onDate={(d) => void navigate({ search: (s) => ({ ...s, date: d }), replace: true })}
          />
        )}
        {tab === 'chats' && <ChatList />}
        {tab === 'poojas' && <PoojasTab />}
      </Level1Page>
    </>
  );
}
