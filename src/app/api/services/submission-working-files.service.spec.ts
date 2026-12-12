import {afterEach, beforeEach, describe, expect, it} from 'vitest';
import {HttpEventType, provideHttpClient} from '@angular/common/http';
import {HttpTestingController, provideHttpClientTesting} from '@angular/common/http/testing';
import {TestBed} from '@angular/core/testing';
import {Observable} from 'rxjs';
import {Task} from 'src/app/api/models/task';
import API_URL from 'src/app/config/constants/apiUrl';
import {SubmissionWorkingFilesService} from './submission-working-files.service';

const TASK = {project: {id: 1}, definition: {id: 2}} as unknown as Task;
const BASE = `${API_URL}/projects/1/task_def_id/2/working_files`;

describe('SubmissionWorkingFilesService', () => {
  let service: SubmissionWorkingFilesService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(SubmissionWorkingFilesService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists the saved files', () => {
    let result: unknown;
    service.list(TASK).subscribe((saved) => (result = saved));

    const request = httpMock.expectOne(BASE);
    expect(request.request.method).toBe('GET');
    request.flush({files: [], previous_versions: ['file0']});

    expect(result).toEqual({files: [], previous_versions: ['file0']});
  });

  it('uploads one file with progress events', () => {
    const file = new File(['content'], 'worksheet.pdf');
    const types: HttpEventType[] = [];
    service.upload(TASK, 'file0', file).subscribe((event) => types.push(event.type));

    const request = httpMock.expectOne(`${BASE}/file0`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.reportProgress).toBe(true);
    expect((request.request.body as FormData).get('file')).toBe(file);
    request.flush({key: 'file0'});

    expect(types).toContain(HttpEventType.Response);
  });

  it.each<[string, string, string, (s: SubmissionWorkingFilesService) => Observable<unknown>]>([
    [
      'fills from the last submission',
      'POST',
      `${BASE}/from_last_submission`,
      (s) => s.fillFromLastSubmission(TASK),
    ],
    ['removes one file', 'DELETE', `${BASE}/file0`, (s) => s.remove(TASK, 'file0')],
    ['clears all files', 'DELETE', BASE, (s) => s.clear(TASK)],
    ['restores one file', 'POST', `${BASE}/file0/restore`, (s) => s.restore(TASK, 'file0')],
  ])('%s', (_name, method, url, call) => {
    call(service).subscribe();

    const request = httpMock.expectOne(url);
    expect(request.request.method).toBe(method);
    request.flush({});
  });

  it('gives the submit address', () => {
    expect(service.submitUrl(TASK)).toBe(`${BASE}/submit`);
  });
});
