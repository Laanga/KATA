import { HomeView } from '@/components/dashboard/HomeView';
import { mcpPublic } from '@/lib/mcp/config';

export default function HomePage() {
  return <HomeView assistants={mcpPublic()} />;
}
