import { ComponentFixture, TestBed } from '@angular/core/testing'
import { NO_ERRORS_SCHEMA } from '@angular/core'
import { MatSnackBar } from '@angular/material/snack-bar'
import { ActivatedRoute } from '@angular/router'
import { BehaviorSubject, of, throwError } from 'rxjs'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'

import { ConfigureProviderComponent } from './configure-provider.component'
import { MarketplaceService } from '../../services/marketplace.service'
import { NavigationExternalService } from '../../../../../../../../../../../src/app/services/navigation-external.service'
import { MARKETPLACE_CONFIGURE_PROVIDERS_MENU } from '../../models/menu.model'

describe('ConfigureProviderComponent', () => {
  let component: ConfigureProviderComponent
  let fixture: ComponentFixture<ConfigureProviderComponent>
  let marketPlaceSvc: any

  beforeEach(() => {
    marketPlaceSvc = {
      currentMenuItem: new BehaviorSubject<any>(0),
      newProviderAdded: new BehaviorSubject<any>(null),
      providerSettingsSaved: new BehaviorSubject<boolean>(false),
      getProviderDetails: jest.fn().mockReturnValue(of({ result: { id: '1' } })),
      getSavedSSOConfiguration: jest.fn().mockReturnValue(of({ params: { status: 'success' }, result: {} })),
      clearSavedSSOConfiguration: jest.fn(),
      savedIntegrationProtocol: new BehaviorSubject<string>(''),
      get savedIntegrationProtocolValue() { return this.savedIntegrationProtocol.value },
      setSavedIntegrationProtocol(protocol: string) { this.savedIntegrationProtocol.next(protocol) },
      isMenuItemHiddenForSavedProtocol(slug: string) {
        return slug === 'active_courses' && this.savedIntegrationProtocol.value === 'LTI'
      },
      savedDeepLinkingUrl: new BehaviorSubject<string>(''),
      setSavedDeepLinkingUrl(url: string) { this.savedDeepLinkingUrl.next(url || '') },
    }
    TestBed.configureTestingModule({
      declarations: [ConfigureProviderComponent],
      providers: [
        { provide: ActivatedRoute, useValue: { data: of({ providerDetails: { data: { result: { id: '1' } } } }), queryParams: of({}) } },
        { provide: MatSnackBar, useValue: { open: jest.fn(), openFromComponent: jest.fn() } },
        { provide: MarketplaceService, useValue: marketPlaceSvc },
        { provide: NavigationExternalService, useValue: { breadcrumnItems: new BehaviorSubject<any>([]) } },
        { provide: ConfigurationsService, useValue: { userRoles: new Set(['spv_admin']) } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    })
    fixture = TestBed.createComponent(ConfigureProviderComponent)
    component = fixture.componentInstance
    // ngAfterViewInit updates activeMenuItem, so skip the dev-mode checkNoChanges pass
    fixture.detectChanges(false)
  })

  it('should create', () => {
    expect(component).toBeTruthy()
  })

  it('should set the first menu item as active after view init', () => {
    expect(component.activeMenuItem).toBe(MARKETPLACE_CONFIGURE_PROVIDERS_MENU[0].slug)
  })

  it('should update active menu on activeMenuItemEvent', () => {
    component.activeMenuItemEvent({ activeMenuItem: { slug: 'abc' } })
    expect(component.activeMenuItem).toBe('abc')
    expect(component.currentMenuDetails).toEqual({ slug: 'abc' })
  })

  describe('Provider settings saved', () => {
    it('should not count as saved while the provider has no saved settings', () => {
      expect(marketPlaceSvc.providerSettingsSaved.value).toBe(false)
    })

    it('should count as saved once the provider details carry a saved licence type and over all limit', () => {
      marketPlaceSvc.getProviderDetails.mockReturnValue(
        of({ result: { id: '1', data: { licenseType: 'Course', overAllLimit: 40000 } } }),
      )
      component.getProviderDetails(true)
      expect(marketPlaceSvc.providerSettingsSaved.value).toBe(true)
    })

    it('should not count as saved when only part of the provider settings is saved', () => {
      marketPlaceSvc.getProviderDetails.mockReturnValue(of({ result: { id: '1', data: { licenseType: 'Course' } } }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.providerSettingsSaved.value).toBe(false)
    })

    it('should be forgotten when the provider page is left', () => {
      marketPlaceSvc.providerSettingsSaved.next(true)
      component.ngOnDestroy()
      expect(marketPlaceSvc.providerSettingsSaved.value).toBe(false)
    })

    it('should forget the provider onboarded here when the page is left', () => {
      marketPlaceSvc.newProviderAdded.next('p1')
      component.ngOnDestroy()
      expect(marketPlaceSvc.newProviderAdded.value).toBeNull()
    })

    it('should open Provider Settings from the Access Settings page', () => {
      component.openProviderSettings()
      expect(component.activeMenuItem).toBe('provider_settings')
      expect(marketPlaceSvc.currentMenuItem.value.slug).toBe('provider_settings')
    })
  })

  describe('Saved integration protocol', () => {
    it('should stay unsaved when the provider has no SSO configuration', () => {
      expect(marketPlaceSvc.getSavedSSOConfiguration).toHaveBeenCalledWith('1')
      expect(marketPlaceSvc.savedIntegrationProtocol.value).toBe('')
    })

    it('should be LTI, without reading SSO, when the provider protocol is LTI', () => {
      marketPlaceSvc.getSavedSSOConfiguration.mockClear()
      marketPlaceSvc.getProviderDetails.mockReturnValue(of({ result: { id: '1', data: { protocol: 'lti' } } }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedIntegrationProtocol.value).toBe('LTI')
      expect(marketPlaceSvc.getSavedSSOConfiguration).not.toHaveBeenCalled()
    })

    it('should be sso when the SSO read API returns a saved configuration', () => {
      marketPlaceSvc.getSavedSSOConfiguration.mockReturnValue(of({ params: { status: 'success' }, result: { ssoData: { ssoId: 's1' } } }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedIntegrationProtocol.value).toBe('sso')
    })

    it('should not read SSO again once a protocol is known', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('sso')
      marketPlaceSvc.getSavedSSOConfiguration.mockClear()
      component.getProviderDetails(true)
      expect(marketPlaceSvc.getSavedSSOConfiguration).not.toHaveBeenCalled()
    })

    it('should stay unsaved when the SSO read API fails', () => {
      marketPlaceSvc.getSavedSSOConfiguration.mockReturnValue(throwError(() => new Error('404')))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedIntegrationProtocol.value).toBe('')
    })

    it('should keep the deep linking URL of an LTI provider', () => {
      marketPlaceSvc.getProviderDetails.mockReturnValue(of({
        result: { id: '1', data: { protocol: 'LTI', ltiConfiguration: { deepLinkingUrl: 'https://tool.example.com/dl' } } },
      }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedDeepLinkingUrl.value).toBe('https://tool.example.com/dl')
    })

    it('should clear the deep linking URL when it is removed from the LTI configuration', () => {
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/dl')
      marketPlaceSvc.getProviderDetails.mockReturnValue(of({
        result: { id: '1', data: { protocol: 'LTI', ltiConfiguration: { deepLinkingUrl: '' } } },
      }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedDeepLinkingUrl.value).toBe('')
    })

    it('should have no deep linking URL for a provider that is not LTI', () => {
      marketPlaceSvc.getProviderDetails.mockReturnValue(of({
        result: { id: '1', data: { protocol: 'sso', ltiConfiguration: { deepLinkingUrl: 'https://tool.example.com/dl' } } },
      }))
      component.getProviderDetails(true)
      expect(marketPlaceSvc.savedDeepLinkingUrl.value).toBe('')
    })

    it('should be forgotten when the provider page is left', () => {
      marketPlaceSvc.savedDeepLinkingUrl.next('https://tool.example.com/dl')
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      component.ngOnDestroy()
      expect(marketPlaceSvc.savedIntegrationProtocol.value).toBe('')
      expect(marketPlaceSvc.clearSavedSSOConfiguration).toHaveBeenCalled()
      expect(marketPlaceSvc.savedDeepLinkingUrl.value).toBe('')
    })
  })

  describe('Course Onboarding for an LTI provider', () => {
    it('should leave Course Onboarding for Provider Details once LTI is saved', () => {
      component.activeMenuItem = 'active_courses'
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      expect(component.activeMenuItem).toBe('provider_details')
      expect(marketPlaceSvc.currentMenuItem.value.slug).toBe('provider_details')
    })

    it('should stay on Course Onboarding for SSO', () => {
      component.activeMenuItem = 'active_courses'
      marketPlaceSvc.savedIntegrationProtocol.next('sso')
      expect(component.activeMenuItem).toBe('active_courses')
    })

    it('should not move away from another tab when LTI is saved', () => {
      component.activeMenuItem = 'sso_integration'
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      expect(component.activeMenuItem).toBe('sso_integration')
    })

    it('should not open Course Onboarding from a ?tab= link for an LTI provider', () => {
      marketPlaceSvc.savedIntegrationProtocol.next('LTI')
      const page = new ConfigureProviderComponent(
        { data: of({}), queryParams: of({ tab: 'active_courses' }) } as any,
        {} as any,
        marketPlaceSvc,
        { breadcrumnItems: new BehaviorSubject<any>([]) } as any,
        { userRoles: new Set(['spv_admin']) } as any,
      )
      page.ngOnInit()
      page.ngAfterViewInit()
      expect(page.activeMenuItem).toBe('provider_details')
      expect(marketPlaceSvc.currentMenuItem.value.slug).toBe('provider_details')
    })
  })

  describe('Opening a tab from the link (?tab=)', () => {
    // the tab the page opens on for a user with these roles (lower case, as ConfigurationsService keeps them)
    const openTab = (tab: string, userRoles: Set<string> | null) => {
      const page = new ConfigureProviderComponent(
        { data: of({}), queryParams: of({ tab }) } as any,
        {} as any,
        marketPlaceSvc,
        { breadcrumnItems: new BehaviorSubject<any>([]) } as any,
        { userRoles } as any,
      )
      page.ngAfterViewInit()
      return page.activeMenuItem
    }

    it('should open Access Settings and Licence Notifications for an SPV admin', () => {
      expect(openTab('access_settings', new Set(['spv_admin']))).toBe('access_settings')
      expect(openTab('licence_notifications', new Set(['spv_admin']))).toBe('licence_notifications')
      expect(marketPlaceSvc.currentMenuItem.value.slug).toBe('licence_notifications')
    })

    it('should keep a user who is not an SPV admin on Provider Details', () => {
      expect(openTab('access_settings', new Set(['mdo_admin']))).toBe('provider_details')
      expect(openTab('licence_notifications', null)).toBe('provider_details')
      expect(marketPlaceSvc.currentMenuItem.value.slug).toBe('provider_details')
    })

    it('should still open the other tabs for a user who is not an SPV admin', () => {
      expect(openTab('provider_settings', new Set(['mdo_admin']))).toBe('provider_settings')
    })
  })
})
