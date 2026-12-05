import { DashboardChart as Chart, StokerCollection, StokerRecord } from "@stoker-platform/types"
import { Card, CardContent, CardHeader, CardTitle } from "./components/ui/card"
import { useCallback, useEffect, useMemo, useState, useRef } from "react"
import { getField, getFieldCustomization, tryFunction } from "@stoker-platform/utils"
import { getCollectionConfigModule, getLoadingState, getSchema, getTimezone } from "@stoker-platform/web-client"
import { Timestamp, Unsubscribe } from "firebase/firestore"
import { DateTime } from "luxon"
import {
    ChartConfig,
    ChartContainer,
    ChartLegend,
    ChartLegendContent,
    ChartTooltip,
    ChartTooltipContent,
} from "./components/ui/chart"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import { getData } from "./utils/getData"
import { preloadCacheEnabled } from "./utils/preloadCacheEnabled"
import { LoadingSpinner } from "./components/ui/loading-spinner"
import { useConnection } from "./providers/ConnectionProvider"

interface DashboardChartProps {
    chart: Chart
    title: string | undefined
    collection: StokerCollection
}

export const DashboardChart = ({ chart, title, collection }: DashboardChartProps) => {
    const schema = getSchema(true)
    const timezone = getTimezone()
    const [connectionStatus] = useConnection()
    // eslint-disable-next-line security/detect-object-injection
    const collectionSchema = schema.collections[collection]
    const { labels, fields, softDelete } = collectionSchema
    const customization = getCollectionConfigModule(collection)
    const isPreloadCacheEnabled = preloadCacheEnabled(collectionSchema)

    const metricTitle = chart.title || `${title || collection} Over Time`

    const [results, setResults] = useState<StokerRecord[]>([])
    const [isLoading, setIsLoading] = useState(false)
    const isPreloading = getLoadingState()[labels.collection]
    const [isCacheLoading, setIsCacheLoading] = useState(!isPreloading || isPreloading === "Loading")
    const [unsubscribe, setUnsubscribe] = useState<Unsubscribe[] | undefined>(undefined)

    const loadingTimeoutRef = useRef<NodeJS.Timeout | null>(null)
    const debouncedSetIsLoading = useCallback((loading: boolean) => {
        if (loading) {
            if (loadingTimeoutRef.current) {
                clearTimeout(loadingTimeoutRef.current)
            }
            loadingTimeoutRef.current = setTimeout(() => {
                setIsLoading(true)
            }, 500)
        } else {
            if (loadingTimeoutRef.current) {
                clearTimeout(loadingTimeoutRef.current)
                loadingTimeoutRef.current = null
            }
            setIsLoading(false)
        }
    }, [])

    const constraints = useMemo(() => {
        const existingConstraints = [...(chart.constraints || [])]
        if (softDelete?.archivedField) {
            existingConstraints.push([softDelete.archivedField, "==", false])
        }
        return existingConstraints
    }, [])

    useEffect(() => {
        debouncedSetIsLoading(true)
        getData(collectionSchema, constraints, debouncedSetIsLoading, setResults, setUnsubscribe, chart.forceServer)
        return () => {
            unsubscribe?.forEach((unsubscribe) => unsubscribe())
            if (loadingTimeoutRef.current) {
                clearTimeout(loadingTimeoutRef.current)
            }
        }
    }, [])

    const cacheLoading = useCallback(() => {
        setIsCacheLoading(true)
    }, [])

    const cacheLoaded = useCallback(() => {
        setIsCacheLoading(false)
    }, [constraints])

    useEffect(() => {
        if (isPreloadCacheEnabled) {
            document.addEventListener(`stoker:loading:${labels.collection}`, cacheLoading)
            document.addEventListener(`stoker:loaded:${labels.collection}`, cacheLoaded)
            const isPreloading = getLoadingState()[labels.collection]
            if (isPreloading === "Loaded") {
                cacheLoaded()
            }
        }
        return () => {
            if (isPreloadCacheEnabled) {
                document.removeEventListener(`stoker:loading:${labels.collection}`, cacheLoading)
                document.removeEventListener(`stoker:loaded:${labels.collection}`, cacheLoaded)
            }
        }
    }, [])

    type ChartData = { date: string; metric1: number; metric2?: number }[]

    const chartData: ChartData = useMemo(() => {
        if (!results) return []
        const chartData: ChartData = []
        const interval = chart.interval || "day"
        let numberOfIntervals = chart.numberOfIntervals
        if (!numberOfIntervals) {
            if (interval === "day") {
                numberOfIntervals = 90
            } else if (interval === "month") {
                numberOfIntervals = 6
            } else if (interval === "year") {
                numberOfIntervals = 3
            }
        }
        const offset = chart.offset || 0
        const counts = new Map<string, { metric1: number; metric2: number }>()
        const addCount = (date: string, metric1: unknown, metric2: unknown) => {
            const count = counts.get(date) || { metric1: 0, metric2: 0 }
            if (typeof metric1 === "number") count.metric1++
            if (typeof metric2 === "number") count.metric2++
            counts.set(date, count)
        }
        if (chart.formula1) {
            results?.forEach((record: StokerRecord) => {
                if (!record[chart.dateField] || !chart.formula1) return
                const date = DateTime.fromJSDate((record[chart.dateField] as Timestamp).toDate(), {
                    zone: timezone,
                })
                    .startOf(interval)
                    .toISO()
                    ?.split("T")[0]
                const metric1 = chart.formula1(record)
                let metric2
                if (chart.formula2) {
                    metric2 = chart.formula2(record)
                }
                if (date && (typeof metric1 === "number" || typeof metric2 === "number")) {
                    addCount(date, metric1, metric2)
                    const existingInterval = chartData.find((item) => item.date === date)
                    if (existingInterval) {
                        existingInterval.metric1 += metric1
                        if (metric2) {
                            existingInterval.metric2 = (existingInterval.metric2 ?? 0) + metric2
                        }
                    } else {
                        chartData.push({ date, metric1, metric2 })
                    }
                }
            })
            chartData.sort((a, b) => {
                if (a.date < b.date) return -1
                if (a.date > b.date) return 1
                return 0
            })
        } else if (chart.metricField1) {
            results?.forEach((record: StokerRecord) => {
                if (!record[chart.dateField] || !chart.metricField1) return
                const date = DateTime.fromJSDate((record[chart.dateField] as Timestamp).toDate(), {
                    zone: timezone,
                })
                    .startOf(interval)
                    .toISO()
                    ?.split("T")[0]
                const metric1 = record[chart.metricField1]
                let metric2
                if (chart.metricField2) {
                    metric2 = record[chart.metricField2]
                }
                if (date && (metric1 || metric2)) {
                    addCount(date, metric1, metric2)
                    const existingInterval = chartData.find((item) => item.date === date)
                    if (existingInterval) {
                        existingInterval.metric1 += metric1
                        if (metric2) {
                            existingInterval.metric2 = (existingInterval.metric2 ?? 0) + metric2
                        }
                    } else {
                        chartData.push({ date, metric1, metric2 })
                    }
                }
            })
            chartData.sort((a, b) => {
                if (a.date < b.date) return -1
                if (a.date > b.date) return 1
                return 0
            })
        } else {
            const dateMap = new Map<string, number>()

            results?.forEach((record: StokerRecord) => {
                if (!record[chart.dateField]) return
                const date = DateTime.fromJSDate((record[chart.dateField] as Timestamp).toDate(), {
                    zone: timezone,
                })
                    .startOf(interval)
                    .toISO()
                    ?.split("T")[0]
                if (date) {
                    dateMap.set(date, (dateMap.get(date) || 0) + 1)
                }
            })
            Array.from(dateMap.entries())
                .sort(([a], [b]) => {
                    if (a < b) return -1
                    if (a > b) return 1
                    return 0
                })
                .forEach(([date, count]) => {
                    chartData.push({ date, metric1: count })
                })
            chartData.sort((a, b) => {
                if (a.date < b.date) return -1
                if (a.date > b.date) return 1
                return 0
            })
        }

        if (chart.aggregate === "average") {
            chartData.forEach((item) => {
                const count = counts.get(item.date)
                if (!count) return
                if (count.metric1) item.metric1 = item.metric1 / count.metric1
                if (count.metric2 && item.metric2 !== undefined) item.metric2 = item.metric2 / count.metric2
            })
        }

        const startDate = DateTime.now()
            .setZone(timezone)
            .startOf(interval)
            .plus({ [`${interval}s`]: offset })
        const endDate = DateTime.now()
            .setZone(timezone)
            .endOf(interval)
            .plus({ [`${interval}s`]: (numberOfIntervals || 0) + offset })

        const byDate = new Map(chartData.map((item) => [item.date, item]))
        const padMetric2 = !!(chart.metricField2 || chart.formula2)
        const paddedChartData: ChartData = []
        for (let cursor = startDate; cursor < endDate; cursor = cursor.plus({ [`${interval}s`]: 1 })) {
            const key = cursor.toFormat("yyyy-MM-dd")
            const existing = byDate.get(key)
            if (existing) {
                paddedChartData.push(existing)
            } else if (padMetric2) {
                paddedChartData.push({ date: key, metric1: 0, metric2: 0 })
            } else {
                paddedChartData.push({ date: key, metric1: 0 })
            }
        }
        return paddedChartData
    }, [results])

    const metricField1 = chart.metricField1 ? getField(fields, chart.metricField1) : undefined
    const metricField1Customization = metricField1 ? getFieldCustomization(metricField1, customization) : undefined
    const metricField1Title =
        tryFunction(chart.label1) ||
        tryFunction(metricField1Customization?.admin?.label) ||
        metricField1?.name ||
        "Total"
    const metricField2 = chart.metricField2 ? getField(fields, chart.metricField2) : undefined
    const metricField2Customization = metricField2 ? getFieldCustomization(metricField2, customization) : undefined
    const metricField2Title =
        tryFunction(chart.label2) ||
        tryFunction(metricField2Customization?.admin?.label) ||
        metricField2?.name ||
        "Total"

    const hasMetric2 = !!(metricField2 || chart.formula2)

    const currency = tryFunction(chart.currency)
    const formatChartValue = (value: number) => {
        let formatted: string
        if (currency) {
            formatted = `${currency}${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
        } else if (chart.decimal !== undefined) {
            formatted = value.toLocaleString("en-US", { maximumFractionDigits: chart.decimal })
        } else {
            formatted = value.toLocaleString()
        }
        return chart.suffix ? `${formatted}${chart.suffix}` : formatted
    }
    const hasValueFormat = !!currency || chart.decimal !== undefined || !!chart.suffix

    const chartConfig = {
        visitors: {
            label: metricTitle,
        },
        metric1: {
            label: metricField1Title,
            color: "var(--chart-1)",
        },
        metric2: {
            label: metricField2Title,
            color: "var(--chart-2)",
        },
    } satisfies ChartConfig

    return (
        <div className="grid gap-3 flex-1 min-w-0 h-full w-full">
            <Card className="pt-0 w-full h-full">
                <div className="grid h-full">
                    <CardHeader className="flex flex-col justify-center gap-2 space-y-0 2xl:border-r pb-0 2xl:pb-5 pt-5 w-[200px] h-[52px]">
                        <div className="grid flex-1 gap-1">
                            <CardTitle>{metricTitle}</CardTitle>
                        </div>
                    </CardHeader>
                    <CardContent className="flex-1 px-2 sm:px-6 pb-0">
                        {connectionStatus === "online" || isPreloadCacheEnabled ? (
                            isLoading || (isPreloadCacheEnabled && isCacheLoading) ? (
                                <div className="flex items-center justify-center h-[271px]">
                                    <LoadingSpinner size={7} className="relative bottom-6" />
                                </div>
                            ) : (
                                <ChartContainer
                                    config={chartConfig}
                                    className="aspect-auto w-full h-[271px] [&_.recharts-surface]:overflow-visible"
                                >
                                    <AreaChart data={chartData}>
                                        <defs>
                                            <linearGradient id="fill1" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="var(--chart-dark)" stopOpacity={0.8} />
                                                <stop offset="95%" stopColor="var(--chart-light)" stopOpacity={0.1} />
                                            </linearGradient>
                                            <linearGradient id="fill2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="var(--chart-dark)" stopOpacity={0.8} />
                                                <stop offset="95%" stopColor="var(--chart-light)" stopOpacity={0.1} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid vertical={false} className="last:opacity-0" />
                                        <XAxis
                                            dataKey="date"
                                            tickLine={false}
                                            axisLine={false}
                                            tickMargin={8}
                                            minTickGap={32}
                                            tickFormatter={(value) => {
                                                const date = new Date(value)
                                                if (chart.interval === "month" || chart.interval === "year") {
                                                    return date.toLocaleDateString("en-US", {
                                                        month: "short",
                                                    })
                                                } else {
                                                    return date.toLocaleDateString("en-US", {
                                                        month: "short",
                                                        day: "numeric",
                                                    })
                                                }
                                            }}
                                        />
                                        <YAxis hide={!tryFunction(chart.yAxis?.show)} padding={{ top: 16 }} />
                                        <ChartTooltip
                                            cursor={false}
                                            content={
                                                <ChartTooltipContent
                                                    labelFormatter={(value) => {
                                                        const date = new Date(value)
                                                        if (chart.interval === "month" || chart.interval === "year") {
                                                            return date.toLocaleDateString("en-US", {
                                                                month: "short",
                                                            })
                                                        } else {
                                                            return date.toLocaleDateString("en-US", {
                                                                month: "short",
                                                                day: "numeric",
                                                            })
                                                        }
                                                    }}
                                                    indicator="dot"
                                                    valueFormatter={
                                                        hasValueFormat
                                                            ? (value) => formatChartValue(Number(value))
                                                            : undefined
                                                    }
                                                    footer={
                                                        hasMetric2
                                                            ? (payload) => {
                                                                  const total = payload.reduce(
                                                                      (sum, item) => sum + (Number(item.value) || 0),
                                                                      0,
                                                                  )
                                                                  return (
                                                                      <div className="flex w-full justify-between gap-x-2 leading-none items-center">
                                                                          <span className="text-muted-foreground">
                                                                              Total
                                                                          </span>
                                                                          <span className="font-mono font-medium tabular-nums text-foreground">
                                                                              {formatChartValue(total)}
                                                                          </span>
                                                                      </div>
                                                                  )
                                                              }
                                                            : undefined
                                                    }
                                                />
                                            }
                                        />
                                        <Area
                                            dataKey="metric1"
                                            type="natural"
                                            fill="url(#fill1)"
                                            stroke="var(--chart-dark)"
                                            stackId="a"
                                            isAnimationActive={chart.animate ?? true}
                                        />
                                        {hasMetric2 && (
                                            <Area
                                                dataKey="metric2"
                                                type="natural"
                                                fill="url(#fill2)"
                                                stroke="var(--chart-light)"
                                                stackId="a"
                                                isAnimationActive={chart.animate ?? true}
                                            />
                                        )}
                                        {(metricField1 || chart.formula1) && (
                                            <ChartLegend className="pb-3" content={<ChartLegendContent />} />
                                        )}
                                    </AreaChart>
                                </ChartContainer>
                            )
                        ) : (
                            <div className="flex items-center justify-center h-[200px]">
                                <span className="relative bottom-10">Not available in offline mode.</span>
                            </div>
                        )}
                    </CardContent>
                </div>
            </Card>
        </div>
    )
}
