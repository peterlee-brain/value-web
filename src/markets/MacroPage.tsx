import { useState } from 'react'
import { Card } from '@/components/tremor/Card'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { MacroChart } from './macro-chart'
import { macroRegime } from './macro-data'
import { sections } from './macro-sections'
import { TreasuryYieldsPanel } from './treasury-yields-panel'

export default function MacroPage() {
  const [id, setId] = useState(sections[0].id)
  const section = sections.find((item) => item.id === id) ?? sections[0]
  return (
    <div className="min-w-0 space-y-5">
      <h1 className="text-3xl font-semibold tracking-tight">宏观</h1>
      <Tabs defaultValue="yields" className="min-w-0">
        <TabsList>
          <TabsTrigger value="yields">国债利率</TabsTrigger>
          <TabsTrigger value="samples">宏观指标示例</TabsTrigger>
        </TabsList>
        <TabsContent value="yields" className="mt-5">
          <TreasuryYieldsPanel />
        </TabsContent>
        <TabsContent value="samples" className="mt-5 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold">宏观指标示例</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                模拟数据，覆盖 2023 年 11 月至 2026 年 10
                月。分位根据示例历史计算。
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              指标分组
              <select
                aria-label="示例宏观分组"
                value={id}
                onChange={(event) => setId(event.target.value)}
                className="h-9 rounded-md border border-input bg-background px-2 text-sm text-foreground"
              >
                {sections.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              示例宏观概览
            </summary>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {macroRegime.map((item) => (
                <div key={item.label}>
                  <dt className="text-xs text-muted-foreground">
                    {item.label}
                  </dt>
                  <dd className="mt-1 font-medium">{item.state}</dd>
                  <dd className="mt-1 text-xs leading-5 text-muted-foreground">
                    {item.detail}
                  </dd>
                </div>
              ))}
            </dl>
          </details>
          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            {section.charts.map((chart) => (
              <Card key={chart.title}>
                <MacroChart {...chart} />
              </Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
