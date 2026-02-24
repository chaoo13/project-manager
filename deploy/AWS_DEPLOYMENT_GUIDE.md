# AWS EC2 배포 가이드 (Project Manager)

## 📋 사전 준비사항

1. **AWS 계정**
2. **AWS CLI 설치** (선택사항, 로컬에서 관리 시)
3. **SSH 키 페어** (EC2 접속용)

---

## 🚀 Step 1: EC2 인스턴스 생성

### AWS Console에서 EC2 인스턴스 생성

1. **AWS Console** 접속 → EC2 → "인스턴스 시작"

2. **이름**: `project-manager-server`

3. **AMI 선택**: Ubuntu Server 22.04 LTS (64-bit)

4. **인스턴스 유형**:
   - 소규모: `t2.micro` (프리 티어)
   - 중규모: `t3.small` (권장)
   - 대규모: `t3.medium`

5. **키 페어**:
   - 새 키 페어 생성 또는 기존 키 선택
   - `.pem` 파일 안전하게 보관

6. **네트워크 설정**:
   - VPC: 기본 VPC 사용
   - 서브넷: 퍼블릭 서브넷 선택
   - 퍼블릭 IP 자동 할당: 활성화

7. **보안 그룹 규칙**:
   ```
   SSH (22)       - 내 IP만 허용
   HTTP (80)      - 0.0.0.0/0 (모든 곳)
   HTTPS (443)    - 0.0.0.0/0 (모든 곳)
   Custom (3000)  - 0.0.0.0/0 (테스트용, 나중에 제거)
   ```

8. **스토리지**: 20GB gp3 (기본값도 충분)

9. **인스턴스 시작**

---

## 🔧 Step 2: EC2 서버 초기 설정

### SSH로 EC2 접속

```bash
# 키 파일 권한 설정
chmod 400 your-key.pem

# EC2 접속
ssh -i your-key.pem ubuntu@<EC2-Public-IP>
```

### 서버 초기 설정 스크립트 실행

```bash
# 프로젝트 파일을 로컬에서 EC2로 복사
scp -i your-key.pem -r ./deploy/ec2-setup.sh ubuntu@<EC2-IP>:~/

# EC2에서 설정 스크립트 실행
ssh -i your-key.pem ubuntu@<EC2-IP>
chmod +x ~/ec2-setup.sh
./ec2-setup.sh

# 로그아웃 후 다시 접속 (docker 그룹 적용)
exit
ssh -i your-key.pem ubuntu@<EC2-IP>
```

---

## 📦 Step 3: 애플리케이션 배포

### 방법 1: 자동 배포 스크립트 사용 (권장)

로컬 머신에서 실행:

```bash
cd /path/to/ProjectManager

# 실행 권한 부여
chmod +x deploy/deploy.sh

# 배포 실행
./deploy/deploy.sh ubuntu@<EC2-IP> ~/.ssh/your-key.pem
```

### 방법 2: 수동 배포

```bash
# 로컬에서 파일 복사
rsync -avz --exclude 'node_modules' --exclude 'database' \
  -e "ssh -i your-key.pem" \
  ./ ubuntu@<EC2-IP>:/opt/project-manager/

# EC2에서 실행
ssh -i your-key.pem ubuntu@<EC2-IP>
cd /opt/project-manager

# 환경 설정
cp .env.production .env
# .env 파일에서 SESSION_SECRET 변경 필수!
nano .env

# Docker 컨테이너 빌드 및 실행
docker-compose up -d --build

# 상태 확인
docker ps
docker logs -f project-manager
```

---

## 🌐 Step 4: Nginx 설정 (리버스 프록시)

```bash
# Nginx 설정 파일 복사
sudo cp /opt/project-manager/deploy/nginx.conf /etc/nginx/sites-available/project-manager

# 심볼릭 링크 생성
sudo ln -s /etc/nginx/sites-available/project-manager /etc/nginx/sites-enabled/

# 기본 설정 제거
sudo rm /etc/nginx/sites-enabled/default

# 설정 테스트 및 재시작
sudo nginx -t
sudo systemctl reload nginx
```

이제 `http://<EC2-IP>` 로 접속 가능!

---

## 🔒 Step 5: SSL 인증서 설정 (HTTPS)

### 도메인이 있는 경우

```bash
# Certbot으로 SSL 인증서 발급
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com

# 자동 갱신 확인
sudo certbot renew --dry-run
```

### 도메인 없이 사용하는 경우

- HTTP로만 접속 (`http://<EC2-IP>`)
- 또는 AWS Elastic IP 할당 후 무료 도메인 서비스 사용

---

## 📊 Step 6: 모니터링 및 관리

### Docker 로그 확인

```bash
# 실시간 로그
docker logs -f project-manager

# 최근 100줄
docker logs --tail 100 project-manager
```

### 애플리케이션 재시작

```bash
cd /opt/project-manager
docker-compose restart
```

### 업데이트 배포

```bash
# 로컬에서 deploy.sh 재실행
./deploy/deploy.sh ubuntu@<EC2-IP> ~/.ssh/your-key.pem
```

### 데이터베이스 백업

```bash
# EC2에서 실행
docker cp project-manager:/app/database/app.db ./backup_$(date +%Y%m%d).db
```

---

## 🔐 보안 체크리스트

- [ ] `.env` 파일의 `SESSION_SECRET` 변경
- [ ] SSH 포트 22는 내 IP만 허용
- [ ] 3000 포트는 보안 그룹에서 제거 (Nginx 사용 시)
- [ ] HTTPS 설정 완료 (프로덕션 필수)
- [ ] 정기적인 데이터베이스 백업 설정
- [ ] Ubuntu 서버 정기 업데이트

---

## 🆘 문제 해결

### 컨테이너가 시작되지 않는 경우

```bash
docker logs project-manager
docker-compose down
docker-compose up --build
```

### 포트 접속이 안 되는 경우

1. EC2 보안 그룹에서 해당 포트 열려있는지 확인
2. `docker ps`로 컨테이너 실행 상태 확인
3. `curl http://localhost:3000/health` 로 내부 접속 테스트

### 메모리 부족

```bash
# 스왑 파일 생성
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

---

## 💰 비용 최적화 팁

1. **예약 인스턴스**: 1년 이상 사용 시 최대 40% 절약
2. **스팟 인스턴스**: 개발/테스트 환경에서 최대 90% 절약
3. **Elastic IP**: 사용하지 않는 EIP는 요금 부과됨
4. **프리 티어**: t2.micro 12개월 무료 (신규 계정)

---

## 📞 지원

문제가 발생하면 다음 정보와 함께 문의:
- `docker logs project-manager` 출력
- `docker-compose ps` 출력
- EC2 인스턴스 유형 및 리전
