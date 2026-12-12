import {HttpClient, HttpEvent} from '@angular/common/http';
import {Injectable} from '@angular/core';
import {Observable} from 'rxjs';
import {Task} from 'src/app/api/models/task';
import API_URL from 'src/app/config/constants/apiUrl';

/** A file saved on the server for one of a task's upload requirements. */
export interface SubmissionWorkingFile {
  key: string;
  filename: string;
  content_type: string | null;
  byte_size: number;
  /** SHA-256 of the stored file, and of the same requirement's file at the last submission. */
  sha256: string;
  previous_sha256: string | null;
  changed_since_submission: boolean;
  uploaded_at: string;
  uploaded_by: {id: number; name: string} | null;
}

/** The saved files, and which requirements have a submitted copy that Undo can restore. */
export interface SubmissionWorkingFiles {
  files: SubmissionWorkingFile[];
  previous_versions: string[];
}

/**
 * Talks to the API's working files endpoints: files saved one at a time towards a task's
 * submission, which stay between submissions.
 */
@Injectable({providedIn: 'root'})
export class SubmissionWorkingFilesService {
  constructor(private readonly httpClient: HttpClient) {}

  public baseUrl(task: Task): string {
    return `${API_URL}/projects/${task.project.id}/task_def_id/${task.definition.id}/working_files`;
  }

  public fileUrl(task: Task, key: string): string {
    return `${this.baseUrl(task)}/${encodeURIComponent(key)}`;
  }

  /** The address the dialog submits to, sending the status, comment and contributions. */
  public submitUrl(task: Task): string {
    return `${this.baseUrl(task)}/submit`;
  }

  public list(task: Task): Observable<SubmissionWorkingFiles> {
    return this.httpClient.get<SubmissionWorkingFiles>(this.baseUrl(task));
  }

  /** Fill an empty set of saved files from the last submission (older tasks only). */
  public fillFromLastSubmission(task: Task): Observable<SubmissionWorkingFiles> {
    return this.httpClient.post<SubmissionWorkingFiles>(
      `${this.baseUrl(task)}/from_last_submission`,
      {},
    );
  }

  /** Upload or replace one file, reporting upload progress as it goes. */
  public upload(task: Task, key: string, file: File): Observable<HttpEvent<SubmissionWorkingFile>> {
    const form = new FormData();
    form.append('file', file);
    return this.httpClient.put<SubmissionWorkingFile>(this.fileUrl(task, key), form, {
      observe: 'events',
      reportProgress: true,
    });
  }

  public download(task: Task, key: string): Observable<Blob> {
    return this.httpClient.get(this.fileUrl(task, key), {responseType: 'blob'});
  }

  public remove(task: Task, key: string): Observable<unknown> {
    return this.httpClient.delete(this.fileUrl(task, key));
  }

  public clear(task: Task): Observable<unknown> {
    return this.httpClient.delete(this.baseUrl(task));
  }

  /** Put back the file as it was last submitted. */
  public restore(task: Task, key: string): Observable<SubmissionWorkingFile> {
    return this.httpClient.post<SubmissionWorkingFile>(`${this.fileUrl(task, key)}/restore`, {});
  }
}
