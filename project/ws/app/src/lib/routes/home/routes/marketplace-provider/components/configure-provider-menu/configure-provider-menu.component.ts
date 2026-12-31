import { Component, EventEmitter, OnDestroy, OnInit, Output } from '@angular/core'
import { canAccessProviderMenuItem, MARKETPLACE_CONFIGURE_PROVIDERS_MENU } from '../../models/menu.model'
import { MarketplaceService } from '../../services/marketplace.service'
import { ActivatedRoute } from '@angular/router'
import { Subscription } from 'rxjs'
import { ConfigurationsService } from '@sunbird-cb/utils-v2'

@Component({
    selector: 'ws-app-configure-provider-menu',
    templateUrl: './configure-provider-menu.component.html',
    styleUrls: ['./configure-provider-menu.component.scss'],
    standalone: false
})
export class ConfigureProviderMenuComponent implements OnInit, OnDestroy {
  @Output() activeMenu = new EventEmitter<any>();
  activeItem: any
  // a copy, so a provider opened earlier doesn't leave its tabs enabled for the next onboarding
  MENU_ITEMS = MARKETPLACE_CONFIGURE_PROVIDERS_MENU.map(item => ({ ...item }))
  canOnlyView = false
  subscription: Subscription = new Subscription()
  constructor(
    private marketplaceService: MarketplaceService,
    private activatedRoute: ActivatedRoute,
    private configSvc: ConfigurationsService,
  ) {
    this.MENU_ITEMS = this.MENU_ITEMS.filter(item => canAccessProviderMenuItem(item, this.configSvc.userRoles))
    this.activatedRoute.queryParams.subscribe(params => {
      this.canOnlyView = params.status === 'PENDING'
      if (this.canOnlyView) {
        this.MENU_ITEMS = this.MENU_ITEMS.filter(item => item.slug === 'provider_details')
      }

      if (params.id) {
        this.MENU_ITEMS = this.MENU_ITEMS.map(items => {
          items.disabled = false
          return items
        })
      }
    });

    this.subscription.add(
      this.marketplaceService.currentMenuItem.subscribe(menuItem => {
        this.activeItem = menuItem
      })
    )

    this.subscription.add(
      this.marketplaceService.newProviderAdded.subscribe(providerId => {
        if (providerId) {
          this.MENU_ITEMS = this.MENU_ITEMS.map(items => {
            if (items.slug !== 'provider_details') {
              items.disabled = false
            }
            return items
          })
        }
      })
    )

    // An LTI provider gets no Course Onboarding item. A saved protocol can't change while this provider page
    // is open, and the menu is created afresh for each provider, so removing the item is enough.
    this.subscription.add(
      this.marketplaceService.savedIntegrationProtocol.subscribe(() => {
        this.MENU_ITEMS = this.MENU_ITEMS.filter(item => !this.marketplaceService.isMenuItemHiddenForSavedProtocol(item.slug))
      })
    )
  }

  ngOnInit(): void {
  }

  ngOnDestroy(): void {
    if (this.subscription) {
      this.subscription.unsubscribe()
    }
  }

  trackByFn(_index: number, item: any): number {
    return item.id
  }

  setActiveItem(item: any) {
    this.activeItem = item
    this.activeMenu.emit({ activeMenuItem: this.activeItem })
  }
}
