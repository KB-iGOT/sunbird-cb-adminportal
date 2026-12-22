import { AppPublicNavBarComponent } from './app-public-nav-bar.component'
import { ConfigurationsService, NsPage } from '@sunbird-cb/utils-v2'

describe('AppPublicNavBarComponent', () => {
  let component: AppPublicNavBarComponent
  let mockConfigSvc: jest.Mocked<ConfigurationsService>

  beforeEach(() => {
    // Create mocks for the dependencies
    mockConfigSvc = {
      instanceConfig: {
        logos: {
          appTransparent: 'app-icon-url',
        },
        details: {
          appName: 'MyApp',
        },
      },
      primaryNavBar: { background: 'blue' } as Partial<NsPage.INavBackground>,
    } as any

    // Create the component instance
    component = new AppPublicNavBarComponent(mockConfigSvc)
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should initialize appIcon, appName, and navBar on ngOnInit', () => {
    // Call ngOnInit method
    component.ngOnInit()

    // Assert that the appIcon, appName, and navBar are set correctly
    expect(component.appIcon).toBe('app-icon-url')
    expect(component.appName).toBe('MyApp')
    expect(component.navBar).toEqual({ background: 'blue' })
  })

  it('should have showPublicNavbar as true', () => {
    expect(component.showPublicNavbar).toBe(true)
  })
})
