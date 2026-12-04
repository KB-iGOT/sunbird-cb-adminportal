import { Injectable } from '@angular/core'
import { ActivatedRouteSnapshot, Resolve, RouterStateSnapshot } from '@angular/router'
import { Observable, of } from 'rxjs'
import { catchError, map } from 'rxjs/operators'
import * as _ from 'lodash'
import { MarketplaceService } from './marketplace.service'

@Injectable({
  providedIn: 'root',
})
export class MarketPlaceConfigurationResolverService implements Resolve<any> {

  constructor(
    private marketPlaceSvc: MarketplaceService
  ) { }

  resolve(
    _route: ActivatedRouteSnapshot,
    _state: RouterStateSnapshot
  ): Observable<any> {
    return this.marketPlaceSvc.readMarketPlaceConfiguration().pipe(
      map((response: any) => _.get(response, 'result.form.data', null)),
      catchError(() => of(null)),
    )
  }
}
