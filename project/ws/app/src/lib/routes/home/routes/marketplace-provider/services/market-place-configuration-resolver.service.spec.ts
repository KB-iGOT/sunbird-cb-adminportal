import { of, throwError } from 'rxjs'
import { MarketPlaceConfigurationResolverService } from './market-place-configuration-resolver.service'

describe('MarketPlaceConfigurationResolverService', () => {
  let service: MarketPlaceConfigurationResolverService
  let marketPlaceSvc: any
  const route: any = {}
  const state: any = {}

  beforeEach(() => {
    marketPlaceSvc = {
      readMarketPlaceConfiguration: jest.fn(),
    }
    service = new MarketPlaceConfigurationResolverService(marketPlaceSvc)
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  it('should be created', () => {
    expect(service).toBeTruthy()
  })

  describe('resolve', () => {
    it('should return the form from the response', done => {
      const form: any = {
        data: { protocalList: [{ name: 'SSO integration', value: 'sso', disable: false }] },
      }
      marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(of({ result: { form } }))

      service.resolve(route, state).subscribe((result: any) => {
        expect(marketPlaceSvc.readMarketPlaceConfiguration).toHaveBeenCalledTimes(1)
        expect(result).toEqual(form)
        done()
      })
    })

    it('should return null when the response has no form', done => {
      marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(of({ result: {} }))

      service.resolve(route, state).subscribe((result: any) => {
        expect(result).toBeNull()
        done()
      })
    })

    it('should return null when the response is undefined', done => {
      marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(of(undefined))

      service.resolve(route, state).subscribe((result: any) => {
        expect(result).toBeNull()
        done()
      })
    })

    it('should return null when the api fails', done => {
      marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(throwError(new Error('failed')))

      service.resolve(route, state).subscribe((result: any) => {
        expect(marketPlaceSvc.readMarketPlaceConfiguration).toHaveBeenCalledTimes(1)
        expect(result).toBeNull()
        done()
      })
    })
  })
})
