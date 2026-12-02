# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

DB(데이터베이스) 수업을 듣는 학생. 과제·시험 준비 중에 ER 다이어그램을 그려 제출용 이미지로 저장하거나, CREATE/ALTER TABLE 문법을 연습·확인한다. 노트북 브라우저가 주 환경이며 모바일 접속도 있다.

## Product Purpose

설치·가입 없이 브라우저에서 바로 ERD를 그리고 PNG로 저장하며, 폼을 채워 간단한 SQL(DDL)을 생성하는 무료 도구. 성공 = 학생이 수업에서 배운 표기(Entity/관계/속성, 카디널리티)로 다이어그램을 빠르게 완성해 과제에 붙여 넣는 것.

## Positioning

수업 교재의 Chen 계열 표기(사각형 Entity, 마름모 Action/관계, 타원 Attribute)와 까마귀발 카디널리티를 한 캔버스에서 함께 쓰고, 같은 화면에서 DDL까지 생성하는 한국어 도구.

## Operating Context

- ERD 모드: 도형 추가 → 드래그 배치 → 더블클릭 이름 편집 → 관계 추가 → 카디널리티 클릭 순환 → 이미지로 저장. Undo/Redo, Delete 키.
- SQL 작성 모드: 테이블 생성(컬럼명/형식/PK/NULL/기본값) 및 테이블 변경(ADD/MODIFY/DROP), 생성된 SQL 복사.
- 배포: Netlify 정적 사이트(Parcel 빌드). 카카오 애드핏 광고(데스크톱 728×90, 모바일 320×100)가 수익원.

## Capabilities and Constraints

- 단일 TSX 파일(React 19 + react-konva), 서버·저장 기능 없음.
- 광고 영역과 크기는 유지해야 하며, 작업 영역을 덜 침범하도록 배치한다.
- 기능과 한국어 문구는 유지(리디자인 범위는 시각·배치).

## Brand Commitments

- 이름 "DB도우미", 운영 주체 PRO(ProjectResolutionsOffice), 인스타그램·네이버 블로그 링크, 문의 이메일.
- 도형 유형별 색 구분(Entity/Action/Attribute)은 학습 표기상 구분 수단으로 유지하되 색 값은 바뀔 수 있음.

## Evidence on Hand

후기, 사용자 수, 통계 없음. 지어내지 않는다.

## Product Principles

1. 작업 화면이 주인공: 캔버스와 폼이 화면 대부분을 차지한다.
2. 수업 표기와 일치: 학생이 교재에서 본 기호 그대로.
3. 설치·가입 없이 즉시 사용.
4. 결과물(PNG, SQL)은 제출·복사하기 쉽게.
