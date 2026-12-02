{{/*
Expand the name of the chart.
*/}}
{{- define "heist.name" -}}
{{- default .Chart.Name .Values.nameOverride | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Create a default fully qualified app name (max 63 chars, the DNS label limit).
If the release name already contains the chart name it is used as-is.
*/}}
{{- define "heist.fullname" -}}
{{- if .Values.fullnameOverride }}
{{- .Values.fullnameOverride | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- $name := default .Chart.Name .Values.nameOverride }}
{{- if contains $name .Release.Name }}
{{- .Release.Name | trunc 63 | trimSuffix "-" }}
{{- else }}
{{- printf "%s-%s" .Release.Name $name | trunc 63 | trimSuffix "-" }}
{{- end }}
{{- end }}
{{- end }}

{{/*
Chart name and version as used by the chart label.
*/}}
{{- define "heist.chart" -}}
{{- printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" | trunc 63 | trimSuffix "-" }}
{{- end }}

{{/*
Common labels
*/}}
{{- define "heist.labels" -}}
helm.sh/chart: {{ include "heist.chart" . }}
{{ include "heist.selectorLabels" . }}
app.kubernetes.io/version: {{ include "heist.imageTag" . | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
app.kubernetes.io/part-of: heist
{{- end }}

{{/*
Selector labels
*/}}
{{- define "heist.selectorLabels" -}}
app.kubernetes.io/name: {{ include "heist.name" . }}
app.kubernetes.io/instance: {{ .Release.Name }}
{{- end }}

{{/*
Name of the service account to use
*/}}
{{- define "heist.serviceAccountName" -}}
{{- if .Values.serviceAccount.create }}
{{- default (include "heist.fullname" .) .Values.serviceAccount.name }}
{{- else }}
{{- default "default" .Values.serviceAccount.name }}
{{- end }}
{{- end }}

{{/*
Image tag (defaults to the chart appVersion)
*/}}
{{- define "heist.imageTag" -}}
{{- .Values.image.tag | default .Chart.AppVersion | toString }}
{{- end }}

{{/*
Full image reference
*/}}
{{- define "heist.image" -}}
{{- printf "%s:%s" .Values.image.repository (include "heist.imageTag" .) }}
{{- end }}

{{/*
Volume name for a writable directory, e.g. /var/cache/nginx -> var-cache-nginx
*/}}
{{- define "heist.dirVolumeName" -}}
{{- trimPrefix "-" (regexReplaceAll "[^a-z0-9]+" (lower .) "-") | trunc 63 | trimSuffix "-" }}
{{- end }}
