import { TestBed, inject } from '@angular/core/testing'
import { provideHttpClient } from '@angular/common/http'
import { provideHttpClientTesting } from '@angular/common/http/testing'

import { EmptyRouteGuard } from './empty-route.guard'

describe('EmptyRouteGuard', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [EmptyRouteGuard, provideHttpClient(), provideHttpClientTesting()],
    })
  })

  it('should ...', inject([EmptyRouteGuard], (guard: EmptyRouteGuard) => {
    expect(guard).toBeTruthy()
  }))
})
