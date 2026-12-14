# Cats vs Dogs DevOps project

## Setup (do this first; not a question)

### Install and configure

```bash
# Install: Git, Node 22, Docker Desktop, minikube, kubectl, Helm
# Create accounts: GitHub, Docker Hub (create an access token)
# Unzip, open Git Bash inside the folder, then (use your Docker Hub username):
sed -i 's/DOCKERUSER/yourname/g' docker-compose.yml k8s/*.yaml helm/catsdogs/values.yaml
```

## Question 3: Git, GitHub Actions, Docker Compose

### Git and GitHub (create an empty public repo named catsdogs first)

```bash
git config --global user.name "Your Name"
git config --global user.email "you@example.com"
# GitHub > Settings > Secrets and variables > Actions: add DOCKERHUB_USERNAME, DOCKERHUB_TOKEN
git init -b main
git add .
git commit -m "Initial commit"
git remote add origin https://github.com/YOURGITHUB/catsdogs.git
git push -u origin main
```
Screenshot: git config --list; GitHub repository page

### Feature branch and Pull Request

```bash
git checkout -b feature/title
sed -i "s/|| 'Cats vs Dogs'/|| 'Cats vs Dogs Voting'/" app/server.js
git commit -am "Update page title"
git push -u origin feature/title
# On GitHub: Compare & pull request > Create > Merge pull request
git checkout main
git pull
```
Screenshot: Open Pull Request; Merged Pull Request

### GitHub Actions workflow

```bash
# Actions tab > open the run for main
```
Screenshot: build-test and publish jobs green

### Dockerfile, build, tag, push

```bash
docker login -u yourname
docker build -t yourname/catsdogs:v1 .
docker push yourname/catsdogs:v1
docker build --build-arg VERSION=v2 -t yourname/catsdogs:v2 .
docker push yourname/catsdogs:v2
```
Screenshot: Build and push output; Docker Hub tags page

### Docker Compose with MongoDB, network and volume

```bash
docker compose up -d --build
docker compose ps
docker network ls
docker volume ls
# Open http://localhost:3000, vote, then check that votes survive:
docker compose down
docker compose up -d
```
Screenshot: docker compose ps; Network and volume list; App in browser before and after restart

## Question 1.a: Kubernetes deployment

### 1-3. Deployment, Service, requests and limits

```bash
minikube start --cpus=4 --memory=6g
kubectl apply -f k8s/configmap.yaml -f k8s/secret.yaml -f k8s/deployment.yaml -f k8s/service.yaml
kubectl get pods
kubectl get deployments
kubectl get svc
kubectl describe deployment catsdogs
```
Screenshot: get pods and get deployments; describe output showing limits and requests

### 4. Scale from two to four replicas

```bash
kubectl scale deployment catsdogs --replicas=4
kubectl get pods
```
Screenshot: Scaling command and four pods

### 5-6. Rolling update and verification

```bash
kubectl set image deployment/catsdogs app=yourname/catsdogs:v2
kubectl rollout status deployment/catsdogs
kubectl rollout history deployment/catsdogs
kubectl get deployments
kubectl port-forward svc/catsdogs 8080:80
# Open http://localhost:8080 (page shows Version: v2)
```
Screenshot: Rollout output; Browser showing Version: v2

## Question 1.b: Jobs, configuration and Helm

### 1-2. Job and CronJob (wait about 3 minutes)

```bash
kubectl apply -f k8s/job.yaml -f k8s/cronjob.yaml
kubectl get jobs
kubectl get cronjobs
kubectl logs job/catsdogs-check
```
Screenshot: get jobs, get cronjobs, job log

### 3-4. ConfigMap and Secret

```bash
kubectl get configmap catsdogs-config -o yaml
kubectl describe secret catsdogs-secret
kubectl exec deploy/catsdogs -- printenv APP_TITLE
kubectl exec deploy/catsdogs -- sh -c 'test -n "$DB_PASSWORD" && echo "DB_PASSWORD is set"'
```
Screenshot: ConfigMap, Secret description (value hidden) and env check

### 5. Helm install and upgrade

```bash
helm install webdemo helm/catsdogs -n helmdemo --create-namespace
helm upgrade webdemo helm/catsdogs -n helmdemo --set title="Updated by Helm upgrade"
helm list -n helmdemo
helm history webdemo -n helmdemo
kubectl port-forward -n helmdemo svc/webdemo 8081:80
```
Screenshot: helm list and helm history; Browser showing the updated title

## Question 2.a: CI/CD pipeline

### Self-hosted runner and automatic deployment
Run this after Question 1.a, with minikube running.

```bash
# GitHub > Settings > Actions > Runners > New self-hosted runner
# Run the shown commands in a folder OUTSIDE the project; keep ./run.sh (run.cmd) running
# Settings > Secrets and variables > Actions > Variables: add DEPLOY = true
git commit --allow-empty -m "Trigger deployment"
git push
kubectl get pods
kubectl describe deployment catsdogs
kubectl port-forward svc/catsdogs 8080:80
# Remove the runner after the exam (important for a public repo)
```
Screenshot: All three jobs green (trigger, build, test, publish, deploy); Docker Hub image with 1.0.N tag; Rollout log and new image in describe output; Browser showing Version: 1.0.N

## Question 2.b: Monitoring and alerting

### 1-2. Install Prometheus, Alertmanager, Grafana

```bash
# Get a free URL at https://webhook.site and put it in monitoring/values.yaml (test data only)
helm repo add prometheus-community https://prometheus-community.github.io/helm-charts
helm repo update
helm install mon prometheus-community/kube-prometheus-stack -n monitoring --create-namespace -f monitoring/values.yaml
kubectl get pods -n monitoring
# Each port-forward needs its own terminal
kubectl port-forward -n monitoring svc/mon-kube-prometheus-stack-prometheus 9090:9090
kubectl port-forward -n monitoring svc/mon-kube-prometheus-stack-alertmanager 9093:9093
```
Screenshot: Prometheus Targets page with catsdogs UP; Alerts page with both rules

### 3. Grafana dashboard

```bash
kubectl get secret -n monitoring mon-grafana -o jsonpath="{.data.admin-password}" | base64 -d
kubectl port-forward -n monitoring svc/mon-grafana 3001:80
# http://localhost:3001, user admin > Dashboards > New > Import > monitoring/grafana-dashboard.json
```
Screenshot: Dashboard with four panels

### 4. Simulate high CPU, then failure
Explanation (edit to match what you saw): Under load, CPU on the targeted pod rose towards its 250m limit and the high CPU alert fired. Port-forward sends traffic to one pod only, so the other pods stayed idle. At zero replicas, available pods fell to 0 and the critical alert reached the webhook. After scaling back, the pods became ready and the alert resolved.

```bash
kubectl port-forward svc/catsdogs 8080:80
# In another terminal, run for about 4 minutes, then Ctrl+C:
while true; do curl -s localhost:8080/load > /dev/null; done
# Failure test (wait 2-3 minutes for the alert):
kubectl scale deployment catsdogs --replicas=0
# Recover:
kubectl scale deployment catsdogs --replicas=4
```
Screenshot: CatsDogsHighCPU firing; CatsDogsDown firing; Notification on webhook.site; Dashboard during the incident and after recovery
Feature update 
