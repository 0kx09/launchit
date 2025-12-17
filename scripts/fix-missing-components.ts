import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
const supabase = createClient(supabaseUrl, supabaseKey)

// Get the latest project ID
async function getLatestProject() {
  const { data, error } = await supabase
    .from('projects')
    .select('id, name')
    .order('created_at', { ascending: false })
    .limit(1)
    .single()

  if (error) throw error
  return data
}

const missingComponents = [
  {
    path: 'components/dashboard/StatsCards.tsx',
    language: 'typescript',
    content: `export default function StatsCards() {
  const stats = [
    { label: 'Total Clients', value: '24', change: '+12%', trend: 'up' },
    { label: 'Active Campaigns', value: '8', change: '+5%', trend: 'up' },
    { label: 'Monthly Revenue', value: '$45,200', change: '+23%', trend: 'up' },
    { label: 'ROI Average', value: '340%', change: '+18%', trend: 'up' },
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
      {stats.map((stat, index) => (
        <div key={index} className="bg-white p-6 rounded-lg shadow">
          <p className="text-sm text-gray-600 mb-1">{stat.label}</p>
          <p className="text-3xl font-bold mb-2">{stat.value}</p>
          <p className={\`text-sm \${stat.trend === 'up' ? 'text-green-600' : 'text-red-600'}\`}>
            {stat.change}
          </p>
        </div>
      ))}
    </div>
  )
}`
  },
  {
    path: 'components/dashboard/RevenueChart.tsx',
    language: 'typescript',
    content: `export default function RevenueChart() {
  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-bold mb-4">Revenue Overview</h2>
      <div className="h-64 flex items-center justify-center text-gray-400">
        <p>Chart visualization - Install recharts or chart.js for real charts</p>
      </div>
    </div>
  )
}`
  },
  {
    path: 'components/dashboard/ClientsList.tsx',
    language: 'typescript',
    content: `export default function ClientsList() {
  const clients = [
    { name: 'Acme Corp', status: 'Active', spend: '$12,500' },
    { name: 'TechStart Inc', status: 'Active', spend: '$8,900' },
    { name: 'Global Solutions', status: 'Pending', spend: '$15,200' },
    { name: 'Innovation Labs', status: 'Active', spend: '$6,700' },
  ]

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-bold mb-4">Recent Clients</h2>
      <div className="space-y-4">
        {clients.map((client, index) => (
          <div key={index} className="flex justify-between items-center border-b pb-3">
            <div>
              <p className="font-semibold">{client.name}</p>
              <p className="text-sm text-gray-600">{client.status}</p>
            </div>
            <p className="font-bold">{client.spend}</p>
          </div>
        ))}
      </div>
    </div>
  )
}`
  },
  {
    path: 'components/dashboard/RecentActivity.tsx',
    language: 'typescript',
    content: `export default function RecentActivity() {
  const activities = [
    { action: 'New campaign launched', client: 'Acme Corp', time: '2 hours ago' },
    { action: 'Report generated', client: 'TechStart Inc', time: '5 hours ago' },
    { action: 'Meeting scheduled', client: 'Global Solutions', time: '1 day ago' },
    { action: 'Contract signed', client: 'Innovation Labs', time: '2 days ago' },
  ]

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-bold mb-4">Recent Activity</h2>
      <div className="space-y-4">
        {activities.map((activity, index) => (
          <div key={index} className="border-b pb-3">
            <p className="font-semibold">{activity.action}</p>
            <p className="text-sm text-gray-600">{activity.client} • {activity.time}</p>
          </div>
        ))}
      </div>
    </div>
  )
}`
  },
  {
    path: 'components/dashboard/UpcomingTasks.tsx',
    language: 'typescript',
    content: `export default function UpcomingTasks() {
  const tasks = [
    { task: 'Review campaign performance', due: 'Today', priority: 'High' },
    { task: 'Client meeting with Acme', due: 'Tomorrow', priority: 'High' },
    { task: 'Update social media content', due: 'This week', priority: 'Medium' },
    { task: 'Prepare monthly report', due: 'Next week', priority: 'Low' },
  ]

  return (
    <div className="bg-white p-6 rounded-lg shadow mb-8">
      <h2 className="text-xl font-bold mb-4">Upcoming Tasks</h2>
      <div className="space-y-4">
        {tasks.map((item, index) => (
          <div key={index} className="flex justify-between items-center border-b pb-3">
            <div>
              <p className="font-semibold">{item.task}</p>
              <p className="text-sm text-gray-600">{item.due}</p>
            </div>
            <span className={\`px-3 py-1 rounded-full text-xs font-semibold \${
              item.priority === 'High' ? 'bg-red-100 text-red-600' :
              item.priority === 'Medium' ? 'bg-yellow-100 text-yellow-600' :
              'bg-green-100 text-green-600'
            }\`}>
              {item.priority}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}`
  },
  {
    path: 'components/layout/DashboardLayout.tsx',
    language: 'typescript',
    content: `import { ReactNode } from 'react'

interface DashboardLayoutProps {
  children: ReactNode
}

export default function DashboardLayout({ children }: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <nav className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center">
              <h1 className="text-2xl font-bold text-gray-900">SMMA Dashboard</h1>
            </div>
            <div className="flex items-center space-x-4">
              <button className="text-gray-600 hover:text-gray-900">Notifications</button>
              <button className="text-gray-600 hover:text-gray-900">Profile</button>
            </div>
          </div>
        </div>
      </nav>
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {children}
      </main>
    </div>
  )
}`
  }
]

async function main() {
  try {
    console.log('Getting latest project...')
    const project = await getLatestProject()
    console.log(`Found project: ${project.name} (${project.id})`)

    console.log(`\\nInserting ${missingComponents.length} missing components...`)

    for (const component of missingComponents) {
      console.log(`Creating ${component.path}...`)

      // Check if file already exists
      const { data: existing } = await supabase
        .from('files')
        .select('id')
        .eq('project_id', project.id)
        .eq('path', component.path)
        .single()

      if (existing) {
        console.log(`  ✓ File already exists, updating...`)
        const { error } = await supabase
          .from('files')
          .update({
            content: component.content,
            language: component.language
          })
          .eq('id', existing.id)

        if (error) throw error
      } else {
        console.log(`  ✓ Creating new file...`)
        const { error } = await supabase
          .from('files')
          .insert({
            project_id: project.id,
            path: component.path,
            content: component.content,
            language: component.language
          })

        if (error) throw error
      }
    }

    console.log('\\n✅ All components created successfully!')
    console.log('\\nNow restart your preview to see the changes.')
  } catch (error) {
    console.error('Error:', error)
    process.exit(1)
  }
}

main()
