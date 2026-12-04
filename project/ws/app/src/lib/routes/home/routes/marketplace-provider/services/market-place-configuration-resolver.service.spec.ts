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

  it('should return the form data from the response', done => {
    const formData: any = { protocalList: [{ name: 'SSO integration', value: 'sso', disable: false }] }
    marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(of({ result: { form: { data: formData } } }))

    service.resolve(route, state).subscribe((result: any) => {
      expect(marketPlaceSvc.readMarketPlaceConfiguration).toHaveBeenCalledTimes(1)
      expect(result).toEqual(formData)
      done()
    })
  })

  it('should return null when the response has no form data', done => {
    marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(of({ result: {} }))

    service.resolve(route, state).subscribe((result: any) => {
      expect(result).toBeNull()
      done()
    })
  })

  it('should return null when the api fails', done => {
    marketPlaceSvc.readMarketPlaceConfiguration.mockReturnValue(throwError(() => new Error('failed')))

    service.resolve(route, state).subscribe((result: any) => {
      expect(result).toBeNull()
      done()
    })
  })
})
