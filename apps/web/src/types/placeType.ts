import { AxiosHeaders, AxiosRequestConfig, AxiosResponse } from 'axios'
import { RouteCategoryKey, RoutePoint } from './routeType'

export type PlaceSearchResult = {
  id: string
  name: string
  address: string
  latitude: number
  longitude: number
}

export type placeType = {
  name: string
  middleBizName?: string
  telNo: string
  radius: string
  newAddressList: {
    newAddress: {
      fullAddressRoad: string
    }[]
  }
  pnsLat?: string
  pnsLon?: string
}

export interface TmapPoiItem extends placeType {
  id: string
  pkey: string
  tagoStop?: { cityCode: string; nodeid: string; stopNumber?: string }
  navSeq: string
  collectionType: string
  name: string
  frontLat?: string
  frontLon?: string
  noorLat?: string
  noorLon?: string
  upperAddrName?: string
  middleAddrName?: string
  lowerAddrName?: string
  detailAddrName?: string
  mlClass?: string
  radius: string
}

export interface TmapPoiResponse {
  count: string
  page: string
  totalCount: string
  pois: {
    poi: TmapPoiItem[]
  }
}

export type PlaceApiDataType = AxiosResponse<{
  // data: {
  searchPoiInfo: TmapPoiResponse
  // }
  status: number
  statusText: string
  headers: AxiosHeaders
  config: AxiosRequestConfig
  request: XMLHttpRequest
}>

export type RoutePlaceType = {
  routeArr: placeType[]
}

export type PositionType = {
  coords: {
    latitude: number
    longitude: number
  }
}

// export interface GeolocationPositionType {
//   coords: GeolocationCoordinates
//   timestamp: number
// }

export type MapScriptProps = {
  position: PositionType
}

export type PositionState = {
  position: GeolocationPosition | null
  setPosition: (pos: GeolocationPosition) => void
  clearPosition: () => void
}

export type BusStopArrivalsReady = {
  stopId: string
  tagoStop: NonNullable<TmapPoiItem['tagoStop']>
}

export type RoutePlaceProps = MapScriptProps & {
  queryPurposes: string[]
  queryTime: string
  setRouteList: React.Dispatch<
    React.SetStateAction<Record<RouteCategoryKey, TmapPoiItem[]>>
  >
  selectedRoutePoints: RoutePoint[]
  onBusStopArrivalsReady: (selection: BusStopArrivalsReady | null) => void
}

export type PlaceArgType = {
  position: PositionType | null
  queryPurposes: string[]
  queryTime: string
}
