import { HttpHeaders, HttpResponse } from '@angular/common/http'
import { of, throwError } from 'rxjs'
import * as fileSaver from 'file-saver'

import { FileService } from './upload.service'

jest.mock('file-saver', () => ({ saveAs: jest.fn() }))

describe('FileService', () => {
  let service: FileService
  let http: any
  let snackBar: any
  let loaderStates: boolean[]

  beforeEach(() => {
    http = {
      get: jest.fn().mockReturnValue(of({})),
      post: jest.fn().mockReturnValue(of({ ok: true })),
      delete: jest.fn().mockReturnValue(of({})),
    }
    snackBar = { open: jest.fn() }
    service = new FileService(http, snackBar)
    loaderStates = []
    service.isLoading().subscribe(v => loaderStates.push(v))
    ;(fileSaver.saveAs as unknown as jest.Mock).mockClear()
  })

  it('should be created with loader off', () => {
    expect(service).toBeTruthy()
    expect(loaderStates).toEqual([false])
  })

  it('should upload bulk users and toggle loader', () => {
    const fd = new FormData()
    service.upload('a.csv', fd).subscribe()
    expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/bulkupload', fd)
    expect(loaderStates).toEqual([false, true, false])
  })

  it('should download a file as blob and save it', () => {
    http.get.mockReturnValue(of('blob'))
    service.download('/path/file', 'out.xlsx')
    expect(http.get).toHaveBeenCalledWith('/path/file', { responseType: 'blob' })
    expect(fileSaver.saveAs).toHaveBeenCalledWith('blob', 'out.xlsx')
  })

  describe('downloadWithDispositionName', () => {
    const blob = new Blob(['x'])

    it('should use the given file name', () => {
      http.get.mockReturnValue(of(new HttpResponse({ body: blob })))
      service.downloadWithDispositionName('/f', 'given.xlsx')
      expect(http.get).toHaveBeenCalledWith('/f', { responseType: 'blob', observe: 'response' })
      expect(fileSaver.saveAs).toHaveBeenCalledWith(blob, 'given.xlsx')
      expect(loaderStates).toEqual([false, true, false])
    })

    it('should use the name from Content-Disposition header', () => {
      const headers = new HttpHeaders({ 'Content-Disposition': 'attachment; filename="server.xlsx"' })
      http.get.mockReturnValue(of(new HttpResponse({ body: blob, headers })))
      service.downloadWithDispositionName('/f')
      expect(fileSaver.saveAs).toHaveBeenCalledWith(blob, 'server.xlsx')
    })

    it('should fall back to sample.xlsx when header has no file name', () => {
      const headers = new HttpHeaders({ 'Content-Disposition': 'attachment' })
      http.get.mockReturnValue(of(new HttpResponse({ body: blob, headers })))
      service.downloadWithDispositionName('/f')
      expect(fileSaver.saveAs).toHaveBeenCalledWith(blob, 'sample.xlsx')
    })

    it('should fall back to sample.xlsx when header is missing', () => {
      http.get.mockReturnValue(of(new HttpResponse({ body: blob })))
      service.downloadWithDispositionName('/f')
      expect(fileSaver.saveAs).toHaveBeenCalledWith(blob, 'sample.xlsx')
    })

    it('should not save when body is empty', () => {
      http.get.mockReturnValue(of(new HttpResponse({ body: null })))
      service.downloadWithDispositionName('/f')
      expect(fileSaver.saveAs).not.toHaveBeenCalled()
    })

    it('should show snackbar on error', () => {
      http.get.mockReturnValue(throwError({ status: 500 }))
      service.downloadWithDispositionName('/f')
      expect(snackBar.open).toHaveBeenCalledWith('Could not download the file')
      expect(loaderStates).toEqual([false, true, false])
    })
  })

  it('should download report as csv', () => {
    http.get.mockReturnValue(of({ report: { data: [65, 66] } }))
    service.downloadReport('r1', 'users.xlsx')
    expect(http.get).toHaveBeenCalledWith('/apis/protected/v8/admin/userRegistration/bulkUploadReport/r1')
    expect(fileSaver.saveAs).toHaveBeenCalledWith(expect.any(Blob), 'users-report.csv')
  })

  it('should remove a file and emit the updated list', () => {
    const emitted: string[][] = []
    service.list().subscribe(l => emitted.push(l))
    service.remove('a.csv')
    expect(http.delete).toHaveBeenCalled()
    expect(emitted.length).toBe(1)
  })

  describe('validateFile', () => {
    it('should allow csv and xlsx by default', () => {
      expect(service.validateFile('a.CSV')).toBe(true)
      expect(service.validateFile('a.xlsx')).toBe(true)
      expect(service.validateFile('a.pdf')).toBe(false)
    })

    it('should respect given formats', () => {
      expect(service.validateFile('a.xlsx', ['xlsx'])).toBe(true)
      expect(service.validateFile('a.csv', ['xlsx'])).toBe(false)
    })
  })

  it('should validate excel mime types', () => {
    expect(service.validateExcelFile('application/vnd.ms-excel')).toBe(true)
    expect(service.validateExcelFile('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')).toBe(true)
    expect(service.validateExcelFile('text/csv')).toBe(false)
  })

  it('should get bulk upload data as promise', async () => {
    http.get.mockReturnValue(of({ data: 1 }))
    await expect(service.getBulkUploadData()).resolves.toEqual({ data: 1 })
    expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/bulkupload')
  })

  it('should call simple GET endpoints', () => {
    service.getBulkUploadDataV1('org1')
    expect(http.get).toHaveBeenLastCalledWith('/apis/proxies/v8/user/v1/bulkupload/org1')
    service.getBulkApprovalUploadDataV1()
    expect(http.get).toHaveBeenLastCalledWith('/apis/proxies/v8/workflow/admin/bulkupdate/getstatus')
    service.getBulkDesignationUploadData('org1')
    expect(http.get).toHaveBeenLastCalledWith('/apis/proxies/v8/designation/v1/orgMapping/bulkUpload/progress/details/org1')
    service.getBulkCompetencyUploadData('org1')
    expect(http.get)
      .toHaveBeenLastCalledWith('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/bulkUpload/progress/details/org1')
    service.statusOfBulkUserTransfer('org1')
    expect(http.get).toHaveBeenLastCalledWith('/apis/proxies/v8/user/v1/org-migration/bulk-upload/progress/org1')
  })

  it('should build URL helpers', () => {
    expect(service.downloadBulkUploadSampleFile('fw')).toBe('/apis/proxies/v8/designation/v1/orgMapping/sample/fw')
    expect(service.getBulkDesignationStatus('f.xlsx')).toBe('/apis/proxies/v8/designation/v1/orgMapping/download/f.xlsx')
    expect(service.downloadBulkUploadCompetencySampleFile('fw'))
      .toBe('/apis/proxies/v8/organisation/v1/getCompetencyDesignationMappingFile/sample/fw')
    expect(service.getBulkCompetencyStatus('f.xlsx'))
      .toBe('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/download/f.xlsx')
  })

  it('should upload approval, designation and competency files with loader', () => {
    const fd = new FormData()
    service.uploadApproval('a.csv', fd).subscribe()
    expect(http.post).toHaveBeenLastCalledWith('/apis/proxies/v8/workflow/admin/v2/bulkupdate/transition', fd)
    service.bulkUploadDesignation('a.xlsx', fd, 'fw', 'org').subscribe()
    expect(http.post).toHaveBeenLastCalledWith('/apis/proxies/v8/designation/v1/orgMapping/bulkUpload/org/fw', fd)
    service.bulkUploadCompetency('a.xlsx', fd, 'fw').subscribe()
    expect(http.post).toHaveBeenLastCalledWith('/apis/proxies/v8/organisation/v1/competencyDesignationMappings/bulkUpload/fw', fd)
    expect(loaderStates[loaderStates.length - 1]).toBe(false)
  })

  it('should download bulk user transfer sample file using parent org id', () => {
    http.get.mockReturnValue(of('blob'))
    service.downloadSampleBulkUserTransferFile('sample.xlsx', 'parent-1')
    expect(http.get).toHaveBeenCalledWith('/apis/proxies/v8/user/v1/org-migration/sample-file/parent-1', { responseType: 'blob' })
    expect(fileSaver.saveAs).toHaveBeenCalledWith('blob', 'sample.xlsx')
  })

  describe('uploadBulkUserTransfer', () => {
    it('should post to the parent org id with child org id as query param', () => {
      const fd = new FormData()
      service.uploadBulkUserTransfer(fd, { rootOrgId: 'child-1' }, { id: 'parent-1', orgHierarchyFrameworkId: 'fw-1' }).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/org-migration/bulk-upload/parent-1?orgId=child-1', fd)
      expect(loaderStates[loaderStates.length - 1]).toBe(false)
    })

    it('should use empty values when org data is missing', () => {
      const fd = new FormData()
      service.uploadBulkUserTransfer(fd).subscribe()
      expect(http.post).toHaveBeenCalledWith('/apis/proxies/v8/user/v2/org-migration/bulk-upload/?orgId=', fd)
    })
  })
})
