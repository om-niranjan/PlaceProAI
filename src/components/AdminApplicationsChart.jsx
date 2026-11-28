import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

export default function AdminApplicationsChart({ analytics }) {
  return <>
    <div className="h-[300px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={analytics.monthlyApplications} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="label" tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} />
          <Tooltip />
          <Bar dataKey="count" name="Applications" fill="#004643" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
    <div className="mt-5 flex flex-wrap gap-2">
      {analytics.applicationStatuses.map(item => <span key={item._id} className="rounded-full bg-[#F0EDE5] px-3 py-2 text-xs capitalize">{item._id}: <strong>{item.count}</strong></span>)}
    </div>
  </>;
}
