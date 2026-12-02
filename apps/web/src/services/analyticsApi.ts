import { baseApi } from "@/services/baseApi";
import type { ApiEnvelope } from "@/types/auth.types";
import type { AdsAnalyticsQuery, AdsAnalyticsResponse } from "@tarmeez/types";
import { buildAdsAnalyticsQueryString } from "./ads-analytics-query";

export const analyticsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAdsAnalytics: builder.query<AdsAnalyticsResponse, AdsAnalyticsQuery>({
      query: (query) => `analytics/ads?${buildAdsAnalyticsQueryString(query)}`,
      transformResponse: (response: ApiEnvelope<AdsAnalyticsResponse>) => response.data,
    }),
  }),
});

export const { useGetAdsAnalyticsQuery } = analyticsApi;
