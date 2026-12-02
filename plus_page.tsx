import React, { useState, useRef, useEffect, useCallback, useLayoutEffect, useMemo } from 'react';
import { createRoot } from 'react-dom/client';
// 번들 크기 절감: Konva 전체(필터·모든 도형) 대신 Core + 실제로 쓰는 도형만 불러온다
import { Stage, Layer, Rect, Text, Group, Line, Circle, Ellipse } from 'react-konva/es/ReactKonvaCore.js';
import 'konva/lib/shapes/Rect';
import 'konva/lib/shapes/Text';
import 'konva/lib/shapes/Line';
import 'konva/lib/shapes/Circle';
import 'konva/lib/shapes/Ellipse';
import type Konva from 'konva';

// 논리적 캔버스(스크롤 가능한 작업 영역) 크기. 실제 <canvas>는 화면에 보이는 크기만큼만 만든다.
const BOARD_WIDTH = 3000;
const BOARD_HEIGHT = 2000;

// --- TYPE DEFINITIONS ---

type EntityType = 'Entity' | 'Action' | 'Attribute';
type Cardinality = 'ONE_AND_ONLY_ONE' | 'ZERO_OR_ONE' | 'ONE_OR_MANY' | 'ZERO_OR_MANY' | 'ONE' | 'MANY';
const CARDINALITIES: Cardinality[] = ['ONE_AND_ONLY_ONE', 'ZERO_OR_ONE', 'ONE_OR_MANY', 'ZERO_OR_MANY', 'ONE', 'MANY'];

interface Entity { id: string; x: number; y: number; width: number; height: number; name: string; type: EntityType; }
interface Relationship { id: string; fromId: string; toId: string; startCardinality: Cardinality; endCardinality: Cardinality; }
interface HistoryEntry { entities: { [id: string]: Entity }; relationships: Relationship[]; }
const MAX_HISTORY = 100;

// --- 자동 저장 (브라우저 localStorage, 서버로 보내지 않음) ---
const STORAGE_KEY = 'dbhelper:erd:v1';
const ENTITY_TYPES: EntityType[] = ['Entity', 'Action', 'Attribute'];
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

// 저장된 값이 손상됐거나 예전 형식이어도 앱이 깨지지 않도록 하나씩 검사해서 살릴 수 있는 것만 살린다
const loadSavedDiagram = (): HistoryEntry | null => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (!data || typeof data !== 'object') return null;
    const entities: { [id: string]: Entity } = {};
    for (const e of Object.values(data.entities ?? {}) as any[]) {
      if (e && typeof e.id === 'string' && typeof e.name === 'string' && ENTITY_TYPES.includes(e.type)
          && isNum(e.x) && isNum(e.y) && isNum(e.width) && isNum(e.height)) {
        entities[e.id] = { id: e.id, name: e.name, type: e.type, x: e.x, y: e.y, width: e.width, height: e.height };
      }
    }
    const relationships: Relationship[] = (Array.isArray(data.relationships) ? data.relationships : [])
      .filter((r: any) => r && typeof r.id === 'string' && entities[r.fromId] && entities[r.toId]
        && CARDINALITIES.includes(r.startCardinality) && CARDINALITIES.includes(r.endCardinality))
      .map((r: any) => ({ id: r.id, fromId: r.fromId, toId: r.toId, startCardinality: r.startCardinality, endCardinality: r.endCardinality }));
    return { entities, relationships };
  } catch {
    return null;
  }
};

const saveDiagram = (entry: HistoryEntry) => {
  try {
    if (Object.keys(entry.entities).length === 0) localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, savedAt: Date.now(), ...entry }));
  } catch {
    // 시크릿 모드·저장 공간 부족 등: 저장만 건너뛰고 작업은 계속
  }
};
interface EntityComponentProps { entity: Entity; isSelected: boolean; fontFamily: string; onDragStart: (e: Konva.KonvaEventObject<DragEvent>) => void; onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void; onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void; onClick: (e: Konva.KonvaEventObject<MouseEvent>) => void; onDblClick: (e: Konva.KonvaEventObject<MouseEvent>) => void; }
// 화이트보드 마커 잉크: 도형은 흰 바탕 + 잉크색 외곽선, 선택되면 같은 잉크의 옅은 채움
const BOARD_INK = '#1F2328';
const ENTITY_STYLES: { [key in EntityType]: { fill: string; stroke: string; textColor: string; tint: string } } = {
  Entity: { fill: '#FFFFFF', stroke: '#1E8A5A', textColor: '#17704A', tint: '#C9E6D6' },
  Action: { fill: '#FFFFFF', stroke: '#1F5FBF', textColor: '#1A4FA0', tint: '#CCDDF5' },
  Attribute: { fill: '#FFFFFF', stroke: '#C8352E', textColor: '#A82B25', tint: '#F3CFCB' },
};
const CANVAS_FONT = '"Pretendard Variable", Pretendard, "Malgun Gothic", "Apple SD Gothic Neo", sans-serif';
const CANVAS_FONT_FALLBACK = '"Malgun Gothic", "Apple SD Gothic Neo", sans-serif';

interface ErdViewProps {
  entities: { [id: string]: Entity };
  relationships: Relationship[];
  relationshipsById: { [id: string]: Relationship };
  entityToRelationshipMap: { [id: string]: string[] };
  onStateChange: (entitiesUpdater: (prev: { [id: string]: Entity }) => { [id: string]: Entity }, relationshipsUpdater: (prev: Relationship[]) => Relationship[]) => void;
  selectedEntityId: string | null;
  setSelectedEntityId: React.Dispatch<React.SetStateAction<string | null>>;
  selectedRelationshipId: string | null;
  setSelectedRelationshipId: React.Dispatch<React.SetStateAction<string | null>>;
  relationshipCreation: { active: boolean; fromId: string | null };
  setRelationshipCreation: React.Dispatch<React.SetStateAction<{ active: boolean; fromId: string | null }>>;
  editingEntityId: string | null;
  setEditingEntityId: React.Dispatch<React.SetStateAction<string | null>>;
  showCardinality: boolean;
  containerRef: React.RefObject<HTMLDivElement>;
}

// --- HELPERS ---
const calculateRelationshipRenderProps = (fromEntity: Entity, toEntity: Entity) => {
    const getAnchors = (e: Entity) => [
        { x: e.x + e.width / 2, y: e.y }, 
        { x: e.x + e.width, y: e.y + e.height / 2 }, 
        { x: e.x + e.width / 2, y: e.y + e.height }, 
        { x: e.x, y: e.y + e.height / 2 },
    ];

    const fromAnchors = getAnchors(fromEntity);
    const toAnchors = getAnchors(toEntity);
    let minDistance = Infinity;
    let bestPoints = { from: fromAnchors[0], to: toAnchors[0] };

    for (const fromPoint of fromAnchors) {
        for (const toPoint of toAnchors) {
            const distance = Math.hypot(fromPoint.x - toPoint.x, fromPoint.y - toPoint.y);
            if (distance < minDistance) {
                minDistance = distance;
                bestPoints = { from: fromPoint, to: toPoint };
            }
        }
    }

    const points = [bestPoints.from.x, bestPoints.from.y, bestPoints.to.x, bestPoints.to.y];
    const angleRad = Math.atan2(bestPoints.to.y - bestPoints.from.y, bestPoints.to.x - bestPoints.from.x);
    const angleDeg = angleRad * (180 / Math.PI);
    const offset = 20;

    const startSymbolProps = {
        x: bestPoints.from.x + offset * Math.cos(angleRad),
        y: bestPoints.from.y + offset * Math.sin(angleRad),
        rotation: angleDeg + 180,
    };

    const endSymbolProps = {
        x: bestPoints.to.x - offset * Math.cos(angleRad),
        y: bestPoints.to.y - offset * Math.sin(angleRad),
        rotation: angleDeg,
    };

    return { points, startSymbolProps, endSymbolProps };
};


// --- ERD REUSABLE COMPONENTS with custom comparison ---

const areEntityShapesEqual = (prevProps, nextProps) => {
    return (
        prevProps.isSelected === nextProps.isSelected &&
        prevProps.entity.type === nextProps.entity.type &&
        prevProps.entity.width === nextProps.entity.width &&
        prevProps.entity.height === nextProps.entity.height
    );
};

const EntityShape = React.memo(({ entity, isSelected }: { entity: Entity, isSelected: boolean }) => {
    const styles = ENTITY_STYLES[entity.type];
    // 그림자 없음: 보드 위 마커 선처럼 보이고, 캔버스 그리기 비용도 줄어든다
    const commonProps = {
        fill: isSelected ? styles.tint : styles.fill,
        stroke: styles.stroke,
        strokeWidth: isSelected ? 5 : 3,
        perfectDrawEnabled: false,
    };

    switch (entity.type) {
        case 'Entity': return <Rect {...commonProps} width={entity.width} height={entity.height} cornerRadius={6} />;
        case 'Action': return <Line {...commonProps} points={[entity.width / 2, 0, entity.width, entity.height / 2, entity.width / 2, entity.height, 0, entity.height / 2]} closed />;
        case 'Attribute': return <Ellipse {...commonProps} x={entity.width / 2} y={entity.height / 2} radiusX={entity.width / 2} radiusY={entity.height / 2} />;
        default: return <Rect {...commonProps} width={entity.width} height={entity.height} cornerRadius={6} />;
    }
}, areEntityShapesEqual);


const areEntitiesEqual = (prevProps: EntityComponentProps, nextProps: EntityComponentProps) => {
  const { entity: prevEntity, isSelected: prevIsSelected } = prevProps;
  const { entity: nextEntity, isSelected: nextIsSelected } = nextProps;

  // Check if any prop that affects rendering or behavior has changed.
  // This now includes event handlers to prevent stale closures.
  return (
    prevIsSelected === nextIsSelected &&
    prevEntity.id === nextEntity.id &&
    prevEntity.x === nextEntity.x &&
    prevEntity.y === nextEntity.y &&
    prevEntity.width === nextEntity.width &&
    prevEntity.height === nextEntity.height &&
    prevEntity.name === nextEntity.name &&
    prevEntity.type === nextEntity.type &&
    prevProps.fontFamily === nextProps.fontFamily &&
    prevProps.onClick === nextProps.onClick &&
    prevProps.onDblClick === nextProps.onDblClick &&
    prevProps.onDragStart === nextProps.onDragStart &&
    prevProps.onDragMove === nextProps.onDragMove &&
    prevProps.onDragEnd === nextProps.onDragEnd
  );
};
const EntityComponent = React.memo(({ entity, isSelected, fontFamily, onDragStart, onDragMove, onDragEnd, onClick, onDblClick }: EntityComponentProps) => {
  const styles = ENTITY_STYLES[entity.type];
  const textWidth = entity.type === 'Action' ? entity.width * 0.7 : entity.width;
  const textHeight = entity.type === 'Action' ? entity.height * 0.7 : entity.height;
  return (
    <Group id={entity.id} x={entity.x} y={entity.y} draggable onDragStart={onDragStart} onDragMove={onDragMove} onDragEnd={onDragEnd} onClick={onClick} onTap={onClick} onDblClick={onDblClick} onDblTap={onDblClick}>
      <EntityShape entity={entity} isSelected={isSelected} />
      <Text text={entity.name} fontSize={18} fontStyle="bold" fontFamily={fontFamily} fill={styles.textColor} width={textWidth} height={textHeight} x={(entity.width - textWidth) / 2} y={(entity.height - textHeight) / 2} padding={10} align="center" verticalAlign="middle" listening={false} />
    </Group>
  );
}, areEntitiesEqual);


const areCardinalitySymbolsEqual = (prevProps, nextProps) => {
    return (
        prevProps.x === nextProps.x &&
        prevProps.y === nextProps.y &&
        prevProps.rotation === nextProps.rotation &&
        prevProps.cardinality === nextProps.cardinality
    );
}
const CardinalitySymbol = React.memo(({ x, y, rotation, cardinality, onClick, onMouseEnter, onMouseLeave, name }: { name?: string; x: number; y: number; rotation: number; cardinality: Cardinality; onClick: (e: Konva.KonvaEventObject<MouseEvent>) => void; onMouseEnter: (e: Konva.KonvaEventObject<MouseEvent>) => void; onMouseLeave: (e: Konva.KonvaEventObject<MouseEvent>) => void }) => {
    const symbolColor = BOARD_INK;
    const strokeWidth = 2;
    const shapeProps = { stroke: symbolColor, strokeWidth, perfectDrawEnabled: false };

    const renderSymbol = () => {
        switch (cardinality) {
            case 'ONE': return <Line {...shapeProps} points={[0, -8, 0, 8]} />;
            case 'MANY': return <Group><Line {...shapeProps} points={[0, 0, 12, -8]} /><Line {...shapeProps} points={[0, 0, 12, 0]} /><Line {...shapeProps} points={[0, 0, 12, 8]} /></Group>;
            case 'ONE_AND_ONLY_ONE': return <Group><Line {...shapeProps} points={[-2, -8, -2, 8]} /><Line {...shapeProps} points={[2, -8, 2, 8]} /></Group>;
            case 'ZERO_OR_ONE': return <Group><Line {...shapeProps} points={[12, -8, 12, 8]} /><Circle {...shapeProps} x={4} y={0} radius={4} /></Group>;
            case 'ONE_OR_MANY': return <Group><Line {...shapeProps} points={[0, -8, 0, 8]} /><Line {...shapeProps} points={[4, 0, 16, -8]} /><Line {...shapeProps} points={[4, 0, 16, 0]} /><Line {...shapeProps} points={[4, 0, 16, 8]} /></Group>;
            case 'ZERO_OR_MANY': return <Group><Line {...shapeProps} points={[12, 0, 24, -8]} /><Line {...shapeProps} points={[12, 0, 24, 0]} /><Line {...shapeProps} points={[12, 0, 24, 8]} /><Circle {...shapeProps} x={4} y={0} radius={4} /></Group>;
            default: return null;
        }
    };
    return (<Group name={name} x={x} y={y} rotation={rotation} onClick={onClick} onTap={onClick} onMouseEnter={onMouseEnter} onMouseLeave={onMouseLeave}>{renderSymbol()}</Group>);
}, areCardinalitySymbolsEqual);

const areRelationshipsEqual = (prevProps, nextProps) => {
  const { fromEntity: prevFrom, toEntity: prevTo, relationship: prevRel, isSelected: prevIsSelected, showCardinality: prevShowCardinality } = prevProps;
  const { fromEntity: nextFrom, toEntity: nextTo, relationship: nextRel, isSelected: nextIsSelected, showCardinality: nextShowCardinality } = nextProps;

  if (!prevFrom || !prevTo || !nextFrom || !nextTo) return false;

  return (
    prevIsSelected === nextIsSelected &&
    prevShowCardinality === nextShowCardinality &&
    prevRel.id === nextRel.id &&
    prevRel.startCardinality === nextRel.startCardinality &&
    prevRel.endCardinality === nextRel.endCardinality &&
    prevFrom.id === nextFrom.id && prevFrom.x === nextFrom.x && prevFrom.y === nextFrom.y && prevFrom.width === nextFrom.width && prevFrom.height === nextFrom.height &&
    prevTo.id === nextTo.id && prevTo.x === nextTo.x && prevTo.y === nextTo.y && prevTo.width === nextTo.width && prevTo.height === nextTo.height
  );
};
const RelationshipLine = React.memo(({ fromEntity, toEntity, relationship, isSelected, onSelect, onCardinalityChange, showCardinality }: { fromEntity: Entity; toEntity: Entity; relationship: Relationship; isSelected: boolean; onSelect: (e: Konva.KonvaEventObject<MouseEvent>) => void; onCardinalityChange: (e: Konva.KonvaEventObject<MouseEvent>) => void; showCardinality: boolean; }) => {
    if (!fromEntity || !toEntity) return null;
    
    const { points, startSymbolProps, endSymbolProps } = calculateRelationshipRenderProps(fromEntity, toEntity);

    const handleMouseEnter = (e: Konva.KonvaEventObject<MouseEvent>) => { const stage = e.target.getStage(); if (stage) stage.container().style.cursor = 'pointer'; };
    const handleMouseLeave = (e: Konva.KonvaEventObject<MouseEvent>) => { const stage = e.target.getStage(); if (stage) stage.container().style.cursor = 'default'; };
    return (<Group id={relationship.id}><Line name="relationship-line" points={points} stroke={isSelected ? BOARD_INK : '#5B636B'} strokeWidth={isSelected ? 4 : 2.5} hitStrokeWidth={14} onClick={onSelect} onTap={onSelect} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} perfectDrawEnabled={false} />{showCardinality && (<><CardinalitySymbol name="start-cardinality" x={startSymbolProps.x} y={startSymbolProps.y} rotation={startSymbolProps.rotation} cardinality={relationship.startCardinality} onClick={onCardinalityChange} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} /><CardinalitySymbol name="end-cardinality" x={endSymbolProps.x} y={endSymbolProps.y} rotation={endSymbolProps.rotation} cardinality={relationship.endCardinality} onClick={onCardinalityChange} onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave} /></>)}</Group>);
}, areRelationshipsEqual);

// --- SQL COMPONENTS ---

// 이름 안의 백틱(`)은 두 번 써야 MySQL 식별자가 깨지지 않는다
const quoteIdent = (name: string) => '`' + name.trim().replace(/`/g, '``') + '`';

// 생성된 SQL을 보여 주고 복사할 수 있는 출력 영역
const SqlOutput = ({ sql }: { sql: string }) => {
  const [copied, setCopied] = useState(false);
  const outputRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    setCopied(false);
    // 새로 생성된 SQL이 화면 밖이면 보이도록 스크롤
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    outputRef.current?.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
  }, [sql]);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(sql);
      setCopied(true);
    } catch {
      alert('복사하지 못했습니다. SQL을 직접 선택해서 복사해 주세요.');
    }
  };
  return (
    <div className="sql-output" ref={outputRef}>
      <div className="sql-output-head">
        <span>생성된 SQL</span>
        <button type="button" className="btn btn-quiet" onClick={handleCopy}>{copied ? '복사됨' : 'SQL 복사'}</button>
      </div>
      <pre><code>{sql}</code></pre>
    </div>
  );
};

const SqlCreateTable = ({ tableState, setTableState }) => {
  const { tableName, columns, generatedSql } = tableState;
  const setTableName = (name) => setTableState(prev => ({ ...prev, tableName: name, generatedSql: '' }));
  const setColumns = (cols) => setTableState(prev => ({ ...prev, columns: cols, generatedSql: '' }));
  const setGeneratedSql = (sql) => setTableState(prev => ({ ...prev, generatedSql: sql }));

  const handleAddColumn = () => setColumns([...columns, { id: crypto.randomUUID(), name: '', dataType: 'VARCHAR(255)', isPk: false, allowNull: true, defaultValue: '' }]);
  const handleRemoveColumn = (id: string) => setColumns(columns.filter(c => c.id !== id));

  const handleColumnChange = (id: string, field: string, value: string | boolean) => {
    setColumns(columns.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const handleGenerateSql = () => {
    if (!tableName.trim()) { alert('테이블 이름을 입력하세요.'); return; }
    if (columns.some(c => !c.name.trim())) { alert('모든 컬럼의 이름을 입력하세요.'); return; }
    if (!columns.some(c => c.isPk)) { alert('기본 키(Primary Key)로 지정된 컬럼이 하나 이상 있어야 합니다.'); return; }

    const pkColumns = columns.filter(c => c.isPk).map(c => quoteIdent(c.name)).join(', ');
    const columnDefs = columns.map(c => {
      let def = `  ${quoteIdent(c.name)} ${c.dataType}`;
      if (!c.allowNull) def += ' NOT NULL';
      if (c.defaultValue.trim()) {
        const isNumeric = /^-?\d+(\.\d+)?$/.test(c.defaultValue);
        const isKeyword = ['CURRENT_TIMESTAMP', 'TRUE', 'FALSE', 'NULL'].includes(c.defaultValue.trim().toUpperCase());
        if (isNumeric || isKeyword) {
          def += ` DEFAULT ${c.defaultValue}`;
        } else {
          def += ` DEFAULT '${c.defaultValue.replace(/'/g, "''")}'`;
        }
      }
      return def;
    }).join(',\n');

    const sql = `CREATE TABLE ${quoteIdent(tableName)} (\n${columnDefs},\n  PRIMARY KEY (${pkColumns})\n);`;
    setGeneratedSql(sql);
  };

  return (
    <section className="sql-sheet" aria-labelledby="create-title">
      <h2 id="create-title">테이블 생성</h2>
      <div className="field">
        <label htmlFor="tableName">테이블 이름</label>
        <input type="text" id="tableName" value={tableName} onChange={e => setTableName(e.target.value)} placeholder="예: users" />
      </div>

      <div className="table-scroll">
        <table className="column-table">
          <thead><tr><th scope="col">컬럼명</th><th scope="col">데이터 형식</th><th scope="col" className="c">기본키</th><th scope="col" className="c">NULL 허용</th><th scope="col">기본값</th><th scope="col" className="c"><span className="sr-only">삭제</span></th></tr></thead>
          <tbody>
            {columns.map((col, i) => (
              <tr key={col.id}>
                <td data-label="컬럼명"><input type="text" aria-label={`${i + 1}번째 컬럼명`} value={col.name} onChange={e => handleColumnChange(col.id, 'name', e.target.value)} placeholder="예: id"/></td>
                <td data-label="데이터 형식"><input type="text" className="mono" aria-label={`${i + 1}번째 데이터 형식`} value={col.dataType} onChange={e => handleColumnChange(col.id, 'dataType', e.target.value)} /></td>
                <td className="c" data-label="기본키"><input type="checkbox" aria-label={`${i + 1}번째 컬럼 기본키`} checked={col.isPk} onChange={e => handleColumnChange(col.id, 'isPk', e.target.checked)} /></td>
                <td className="c" data-label="NULL 허용"><input type="checkbox" aria-label={`${i + 1}번째 컬럼 NULL 허용`} checked={col.allowNull} onChange={e => handleColumnChange(col.id, 'allowNull', e.target.checked)} /></td>
                <td data-label="기본값"><input type="text" className="mono" aria-label={`${i + 1}번째 기본값`} value={col.defaultValue} onChange={e => handleColumnChange(col.id, 'defaultValue', e.target.value)} /></td>
                <td className="c col-del"><button type="button" className="icon-btn" aria-label={`${i + 1}번째 컬럼 삭제`} title="컬럼 삭제" onClick={() => handleRemoveColumn(col.id)}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg></button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sheet-actions">
        <button type="button" className="btn" onClick={handleAddColumn}>컬럼 추가</button>
        <button type="button" className="btn btn-primary" onClick={handleGenerateSql}>SQL 생성</button>
      </div>
      {generatedSql && <SqlOutput sql={generatedSql} />}
    </section>
  );
};

const ALTER_OPTIONS: { value: 'ADD' | 'MODIFY' | 'DROP'; label: string }[] = [
  { value: 'ADD', label: '컬럼 추가' },
  { value: 'MODIFY', label: '컬럼 수정' },
  { value: 'DROP', label: '컬럼 삭제' },
];

const SqlAlterTable = ({ alterState, setAlterState }) => {
    const { alterType, tableName, columnName, dataType, generatedSql } = alterState;

    const updateState = (field, value) => setAlterState(prev => ({ ...prev, [field]: value, generatedSql: '' }));

    const handleGenerateSql = () => {
        if (!tableName.trim()) { alert('테이블 이름을 입력하세요.'); return; }
        if (!columnName.trim()) { alert('컬럼 이름을 입력하세요.'); return; }

        let sql = `ALTER TABLE ${quoteIdent(tableName)}`;
        switch(alterType) {
            case 'ADD':
                sql += ` ADD COLUMN ${quoteIdent(columnName)} ${dataType};`;
                break;
            case 'MODIFY':
                sql += ` MODIFY COLUMN ${quoteIdent(columnName)} ${dataType};`;
                break;
            case 'DROP':
                sql += ` DROP COLUMN ${quoteIdent(columnName)};`;
                break;
        }
        setAlterState(prev => ({ ...prev, generatedSql: sql }));
    };

    return (
        <section className="sql-sheet" aria-labelledby="alter-title">
            <h2 id="alter-title">테이블 변경</h2>
            <fieldset className="choice-row">
                <legend className="sr-only">변경 종류</legend>
                {ALTER_OPTIONS.map(opt => (
                    <label key={opt.value} className={alterType === opt.value ? 'is-on' : ''}>
                        <input type="radio" name="alterType" value={opt.value} checked={alterType === opt.value} onChange={() => updateState('alterType', opt.value)} />
                        {opt.label}
                    </label>
                ))}
            </fieldset>
            <div className="field-grid">
                <div className="field"><label htmlFor="alterTableName">테이블 이름</label><input type="text" id="alterTableName" value={tableName} onChange={e => updateState('tableName', e.target.value)} placeholder="예: users"/></div>
                <div className="field"><label htmlFor="alterColumnName">컬럼 이름</label><input type="text" id="alterColumnName" value={columnName} onChange={e => updateState('columnName', e.target.value)} placeholder="예: email"/></div>
                {alterType !== 'DROP' && <div className="field"><label htmlFor="alterDataType">데이터 형식</label><input type="text" className="mono" id="alterDataType" value={dataType} onChange={e => updateState('dataType', e.target.value)}/></div>}
            </div>
            <div className="sheet-actions">
                <button type="button" className="btn btn-primary" onClick={handleGenerateSql}>SQL 생성</button>
            </div>
            {generatedSql && <SqlOutput sql={generatedSql} />}
        </section>
    );
};


const SqlView = ({ view, createTableState, setCreateTableState, alterTableState, setAlterTableState }) => {
    if (view === 'ALTER') return <SqlAlterTable alterState={alterTableState} setAlterState={setAlterTableState} />;
    return <SqlCreateTable tableState={createTableState} setTableState={setCreateTableState} />;
};


// --- ERD VIEW COMPONENT ---

const ErdView = React.forwardRef<Konva.Stage, ErdViewProps>(({
    entities, relationships, relationshipsById, entityToRelationshipMap, onStateChange,
    selectedEntityId, setSelectedEntityId,
    selectedRelationshipId, setSelectedRelationshipId,
    relationshipCreation, setRelationshipCreation,
    editingEntityId, setEditingEntityId,
    showCardinality,
    containerRef,
}, stageRef) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [textareaStyle, setTextareaStyle] = useState<React.CSSProperties>({ display: 'none' });
  const entitiesArray = useMemo(() => Object.values(entities), [entities]);
  
  // 드래그/클릭 핸들러가 최신 데이터를 읽되, 데이터가 바뀔 때마다 핸들러가 새로 만들어지지 않도록 ref로 보관
  // (핸들러 참조가 바뀌면 EntityComponent의 React.memo가 무력화되어 모든 도형이 다시 그려짐)
  const entitiesRef = useRef(entities);
  const relationshipsRef = useRef(relationships);
  const relationshipsByIdRef = useRef(relationshipsById);
  const entityToRelationshipMapRef = useRef(entityToRelationshipMap);
  entitiesRef.current = entities;
  relationshipsRef.current = relationships;
  relationshipsByIdRef.current = relationshipsById;
  entityToRelationshipMapRef.current = entityToRelationshipMap;

  const setEntities = useCallback((updater) => onStateChange(updater, prevRels => prevRels), [onStateChange]);
  const setRelationships = useCallback((updater) => onStateChange(prevEnts => prevEnts, updater), [onStateChange]);

  const dragCacheRef = useRef<{
      draggedNode: Konva.Group | null;
      relNodes: { [relId: string]: { group: Konva.Group; line: Konva.Line | null; startSymbol: Konva.Group | null; endSymbol: Konva.Group | null; } }
  }>({ draggedNode: null, relNodes: {} });

  // 편집창은 스크롤되는 작업 영역 안에 놓이므로, 도형의 논리 좌표를 그대로 쓰면 된다
  // (스크롤·리사이즈 때 다시 계산할 필요 없음)
  useEffect(() => {
      const entity = editingEntityId ? entities[editingEntityId] : undefined;
      if (!entity) {
          setTextareaStyle({ display: 'none' });
          return;
      }
      const styles = ENTITY_STYLES[entity.type];
      const textWidth = entity.type === 'Action' ? entity.width * 0.7 : entity.width;
      const textHeight = entity.type === 'Action' ? entity.height * 0.7 : entity.height;
      const xOffset = (entity.width - textWidth) / 2;
      const yOffset = (entity.height - textHeight) / 2;
      setTextareaStyle({
          display: 'block',
          position: 'absolute',
          top: `${entity.y + yOffset + 5}px`,
          left: `${entity.x + xOffset + 5}px`,
          width: `${textWidth - 10}px`,
          height: `${textHeight - 10}px`,
          backgroundColor: styles.fill,
          color: styles.textColor,
          borderColor: styles.stroke,
      });
  }, [editingEntityId, entities]);

  // 웹폰트가 로드되면 캔버스 글자를 다시 측정·그리도록 글꼴 이름을 바꿔 준다
  const [fontsReady, setFontsReady] = useState(false);
  useEffect(() => {
    if (!document.fonts) { setFontsReady(true); return; }
    let alive = true;
    document.fonts.load('700 18px "Pretendard Variable"', '가A').then(() => { if (alive) setFontsReady(true); }).catch(() => {});
    return () => { alive = false; };
  }, []);

  // 가상 스크롤: <canvas>는 화면 크기만 유지하고, 스크롤 위치만큼 Stage를 반대로 이동시킨다
  const stageHolderRef = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const syncScroll = () => {
      const stage = (stageRef && 'current' in stageRef) ? stageRef.current : null;
      const { scrollLeft, scrollTop } = container;
      if (stageHolderRef.current) {
        stageHolderRef.current.style.transform = `translate(${scrollLeft}px, ${scrollTop}px)`;
      }
      if (stage) {
        stage.position({ x: -scrollLeft, y: -scrollTop });
        stage.batchDraw();
      }
    };
    const syncSize = () => {
      setViewport({
        width: Math.min(container.clientWidth, BOARD_WIDTH),
        height: Math.min(container.clientHeight, BOARD_HEIGHT),
      });
    };
    syncSize();
    syncScroll();
    const ro = new ResizeObserver(() => { syncSize(); syncScroll(); });
    ro.observe(container);
    container.addEventListener('scroll', syncScroll, { passive: true });
    return () => {
      ro.disconnect();
      container.removeEventListener('scroll', syncScroll);
    };
  }, [containerRef, stageRef]);

  // textarea가 display:none 상태에서는 focus()가 무시되므로, 실제로 표시된 뒤에 포커스를 준다
  useEffect(() => {
    if (editingEntityId && textareaStyle.display === 'block' && textareaRef.current) {
      textareaRef.current.focus();
      textareaRef.current.select();
    }
  }, [editingEntityId, textareaStyle.display]);
    
  const handleDragStart = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const stage = e.target.getStage();
    if (!stage) return;
    const mainLayer = stage.findOne('.mainLayer') as Konva.Layer;
    const dragLayer = stage.findOne('.dragLayer') as Konva.Layer;
    if (!mainLayer || !dragLayer) return;

    const draggedNode = e.target as Konva.Group;
    const entityId = draggedNode.id();

    // Ensure the dragged entity is selected to keep state consistent
    setSelectedEntityId(entityId);
    
    dragCacheRef.current.draggedNode = draggedNode;
    dragCacheRef.current.relNodes = {};

    draggedNode.moveTo(dragLayer);
    
    const relationshipIds = entityToRelationshipMapRef.current[entityId] || [];
    for (const relId of relationshipIds) {
        const relNode = mainLayer.findOne('#' + relId) as Konva.Group;
        if (relNode) {
            relNode.moveTo(dragLayer);
            dragCacheRef.current.relNodes[relId] = {
                group: relNode,
                line: relNode.findOne('.relationship-line') as Konva.Line | null,
                startSymbol: relNode.findOne('.start-cardinality') as Konva.Group | null,
                endSymbol: relNode.findOne('.end-cardinality') as Konva.Group | null,
            };
        }
    }
    mainLayer.listening(false);
  }, [setSelectedEntityId]);

  const handleDragMove = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
    const { draggedNode, relNodes } = dragCacheRef.current;
    if (!draggedNode) return;

    const entities = entitiesRef.current;
    const relationshipsById = relationshipsByIdRef.current;
    const entityId = draggedNode.id();
    const currentPos = draggedNode.position();
    const draggedEntityData = entities[entityId];
    if (!draggedEntityData) return;
    
    const tempDraggedEntity = { ...draggedEntityData, x: currentPos.x, y: currentPos.y };
    
    for (const relId in relNodes) {
        const cachedNodes = relNodes[relId];
        const rel = relationshipsById[relId];
        if (!rel || !cachedNodes.line) continue;

        const fromEntity = rel.fromId === entityId ? tempDraggedEntity : entities[rel.fromId];
        const toEntity = rel.toId === entityId ? tempDraggedEntity : entities[rel.toId];
        if (!fromEntity || !toEntity) continue;

        const { points, startSymbolProps, endSymbolProps } = calculateRelationshipRenderProps(fromEntity, toEntity);
        
        cachedNodes.line.points(points);
        
        if (cachedNodes.startSymbol) {
            cachedNodes.startSymbol.position({ x: startSymbolProps.x, y: startSymbolProps.y });
            cachedNodes.startSymbol.rotation(startSymbolProps.rotation);
        }

        if (cachedNodes.endSymbol) {
            cachedNodes.endSymbol.position({ x: endSymbolProps.x, y: endSymbolProps.y });
            cachedNodes.endSymbol.rotation(endSymbolProps.rotation);
        }
    }
  }, []);

    const handleDragEnd = useCallback((e: Konva.KonvaEventObject<DragEvent>) => {
        const stage = e.target.getStage();
        if (!stage) return;
        const mainLayer = stage.findOne('.mainLayer') as Konva.Layer;
        const dragLayer = stage.findOne('.dragLayer') as Konva.Layer;
        if (!mainLayer || !dragLayer) return;
    
        // getChildren()는 살아 있는 배열이라 순회 중 moveTo하면 하나씩 건너뛴다 → 복사본으로 순회
        const { relNodes } = dragCacheRef.current;
        [...dragLayer.getChildren()].forEach(child => {
            child.moveTo(mainLayer);
            // 관계선은 다시 도형 아래로
            if (relNodes[child.id()]) child.moveToBottom();
        });
    
        mainLayer.listening(true);
        dragLayer.listening(false);

        const node = e.currentTarget;
        const id = node.id();
        const x = node.x();
        const y = node.y();
        setEntities(prev => {
            const current = prev[id];
            // 위치가 그대로면 이전 객체를 그대로 반환 → 히스토리에 기록되지 않음
            if (!current || (current.x === x && current.y === y)) return prev;
            return { ...prev, [id]: { ...current, x, y } };
        });
        
        dragCacheRef.current = { draggedNode: null, relNodes: {} };
    }, [setEntities]);

    const handleEntityDblClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
        const id = e.currentTarget.id();
        setRelationshipCreation({ active: false, fromId: null });
        setSelectedRelationshipId(null);
        setSelectedEntityId(null);
        setEditingEntityId(id);
    }, [setRelationshipCreation, setSelectedRelationshipId, setSelectedEntityId, setEditingEntityId]);


  // 한 번의 편집 세션이 이미 확정/취소되었는지 표시 (onBlur 등으로 인한 중복 저장 방지)
  const editDoneRef = useRef(false);
  useEffect(() => {
    if (editingEntityId) editDoneRef.current = false;
  }, [editingEntityId]);

  const handleFinishEditing = useCallback(() => {
    if (!editingEntityId || !textareaRef.current || editDoneRef.current) return;
    editDoneRef.current = true;
    const newName = textareaRef.current.value;
    setEntities(prev => {
        const current = prev[editingEntityId];
        // 이름이 바뀌지 않았으면 히스토리에 기록하지 않음
        if (!current || current.name === newName) return prev;
        return { ...prev, [editingEntityId]: { ...current, name: newName } };
    });
    setEditingEntityId(null);
  }, [editingEntityId, setEntities, setEditingEntityId]);

  const handleTextareaKeyDown = useCallback((e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleFinishEditing();
    }
    if (e.key === 'Escape') {
      // 취소: 이후 onBlur가 발생해도 저장되지 않도록 표시
      editDoneRef.current = true;
      setEditingEntityId(null);
    }
  }, [handleFinishEditing, setEditingEntityId]);

  // 클릭 핸들러가 모드·편집 상태를 ref로 읽게 해서 참조를 고정한다
  // (참조가 바뀌면 관계 모드를 켜고 끄거나 이름을 편집할 때마다 모든 도형·관계선이 다시 렌더링됨)
  const relationshipCreationRef = useRef(relationshipCreation);
  const editingEntityIdRef = useRef(editingEntityId);
  const handleFinishEditingRef = useRef(handleFinishEditing);
  relationshipCreationRef.current = relationshipCreation;
  editingEntityIdRef.current = editingEntityId;
  handleFinishEditingRef.current = handleFinishEditing;

  const handleEntityClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const id = e.currentTarget.id();
    const relationshipCreation = relationshipCreationRef.current;
    if (editingEntityIdRef.current) handleFinishEditingRef.current();

    if (!relationshipCreation.active) {
      setSelectedRelationshipId(null);
      setSelectedEntityId(id);
      return;
    }
    if (!relationshipCreation.fromId) {
      setSelectedEntityId(null);
      setRelationshipCreation({ active: true, fromId: id });
    } else {
        if (relationshipCreation.fromId === id) return;
        const fromId = relationshipCreation.fromId;
        const toId = id;
        const alreadyExists = relationshipsRef.current.some(rel => (rel.fromId === fromId && rel.toId === toId) || (rel.fromId === toId && rel.toId === fromId));
        if (alreadyExists) {
          alert('이미 관계가 설정되어 있는 상태라 관계를 생성할수 없습니다.');
          setRelationshipCreation({ active: false, fromId: null });
          return;
        }
        const newRelationship: Relationship = { id: crypto.randomUUID(), fromId: relationshipCreation.fromId, toId: id, startCardinality: 'ONE_AND_ONLY_ONE', endCardinality: 'ONE_AND_ONLY_ONE' };
        setRelationships(prev => [...prev, newRelationship]);
        setRelationshipCreation({ active: false, fromId: null });
    }
  }, [setRelationships, setRelationshipCreation, setSelectedEntityId, setSelectedRelationshipId]);
  
  const handleRelationshipSelect = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const relationshipGroup = e.currentTarget.getParent();
    const id = relationshipGroup?.id();
    if (!id) return;

    if (editingEntityIdRef.current) handleFinishEditingRef.current();
    setEditingEntityId(null);
    setRelationshipCreation({ active: false, fromId: null });
    setSelectedEntityId(null);
    setSelectedRelationshipId(id);
  }, [setEditingEntityId, setRelationshipCreation, setSelectedEntityId, setSelectedRelationshipId]);

  const handleCardinalityChange = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    const symbolGroup = e.currentTarget;
    const relationshipGroup = symbolGroup.getParent();
    const relationshipId = relationshipGroup?.id();
    const point = symbolGroup.name().startsWith('start') ? 'start' : 'end';
    
    if (!relationshipId) return;

    setRelationships(prevRels =>
      prevRels.map(rel => {
        if (rel.id === relationshipId) {
          const targetProp = point === 'start' ? 'startCardinality' : 'endCardinality';
          const currentCardinality = rel[targetProp];
          const currentIndex = CARDINALITIES.indexOf(currentCardinality);
          const nextIndex = (currentIndex + 1) % CARDINALITIES.length;
          return { ...rel, [targetProp]: CARDINALITIES[nextIndex] };
        }
        return rel;
      })
    );
  }, [setRelationships]);

  const handleStageClick = useCallback((e: Konva.KonvaEventObject<MouseEvent>) => {
    if(e.target === e.target.getStage()) {
      if (editingEntityIdRef.current) handleFinishEditingRef.current();
      setRelationshipCreation({ active: false, fromId: null });
      setSelectedRelationshipId(null);
      setSelectedEntityId(null);
    }
  }, [setRelationshipCreation, setSelectedRelationshipId, setSelectedEntityId]);
  

  const editingEntity = editingEntityId ? entities[editingEntityId] : undefined;

  return (
    <div className={`canvas-container ${relationshipCreation.active ? 'relationship-mode' : ''}`} ref={containerRef}>
      <div className="board-spacer" style={{ width: BOARD_WIDTH, height: BOARD_HEIGHT }}>
        <div className="stage-holder" ref={stageHolderRef}>
        <Stage width={viewport.width || 1} height={viewport.height || 1} ref={stageRef} onClick={handleStageClick} onTap={handleStageClick}>
          <Layer name="mainLayer">
            {relationships.map((rel) => {
                const fromEntity = entities[rel.fromId];
                const toEntity = entities[rel.toId];
                if (!fromEntity || !toEntity) return null;
                return <RelationshipLine key={rel.id} fromEntity={fromEntity} toEntity={toEntity} relationship={rel} isSelected={selectedRelationshipId === rel.id} onSelect={handleRelationshipSelect} onCardinalityChange={handleCardinalityChange} showCardinality={showCardinality} />;
            })}
            {entitiesArray.map((entity) => <EntityComponent key={entity.id} entity={entity} isSelected={selectedEntityId === entity.id || relationshipCreation.fromId === entity.id} onDragStart={handleDragStart} onDragMove={handleDragMove} onDragEnd={handleDragEnd} fontFamily={fontsReady ? CANVAS_FONT : CANVAS_FONT_FALLBACK} onClick={handleEntityClick} onDblClick={handleEntityDblClick} />)}
          </Layer>
          <Layer name="dragLayer" listening={false} />
        </Stage>
        </div>
        {editingEntityId && <div className="entity-editor-wrapper"><textarea ref={textareaRef} style={textareaStyle} defaultValue={editingEntity?.name} onBlur={handleFinishEditing} onKeyDown={handleTextareaKeyDown} className="entity-editor" aria-label="도형 이름"/></div>}
      </div>
    </div>
  );
});


// --- MAIN APP COMPONENT ---

const App = () => {
  const [mode, setMode] = useState<'ERD' | 'SQL'>('ERD');
  const [sqlView, setSqlView] = useState<'CREATE' | 'ALTER'>('CREATE');

  // ERD State
  // 히스토리 스택과 인덱스를 하나의 상태로 관리 → 함수형 업데이트로 updateState를 안정적인 참조로 유지
  // 지난번에 그리던 ERD가 있으면 이어서 연다
  const [historyState, setHistoryState] = useState<{ stack: HistoryEntry[]; index: number }>(() => ({
    stack: [loadSavedDiagram() ?? { entities: {}, relationships: [] }],
    index: 0,
  }));
  const { stack: history, index: historyIndex } = historyState;
  const { entities, relationships } = history[historyIndex];
  
  const [editingEntityId, setEditingEntityId] = useState<string | null>(null);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [relationshipCreation, setRelationshipCreation] = useState<{ active: boolean; fromId: string | null }>({ active: false, fromId: null });
  const [selectedRelationshipId, setSelectedRelationshipId] = useState<string | null>(null);
  const [showCardinality, setShowCardinality] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const erdContainerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);

  // SQL State
  const [createTableState, setCreateTableState] = useState({
      tableName: '',
      columns: [{ id: crypto.randomUUID(), name: '', dataType: 'VARCHAR(255)', isPk: false, allowNull: true, defaultValue: '' }],
      generatedSql: ''
  });
  const [alterTableState, setAlterTableState] = useState({
      alterType: 'ADD' as 'ADD' | 'MODIFY' | 'DROP',
      tableName: '',
      columnName: '',
      dataType: 'VARCHAR(255)',
      generatedSql: ''
  });

  const updateState = useCallback((
    entitiesUpdater: (prev: { [id: string]: Entity }) => { [id: string]: Entity },
    relationshipsUpdater: (prev: Relationship[]) => Relationship[]
  ) => {
    setHistoryState(prev => {
      const { entities: currentEntities, relationships: currentRelationships } = prev.stack[prev.index];
      const newEntities = entitiesUpdater(currentEntities);
      const newRelationships = relationshipsUpdater(currentRelationships);
      // 아무것도 바뀌지 않았으면 히스토리를 쌓지 않음
      if (newEntities === currentEntities && newRelationships === currentRelationships) return prev;

      const newStack = [...prev.stack.slice(0, prev.index + 1), { entities: newEntities, relationships: newRelationships }];
      const trimmed = newStack.length > MAX_HISTORY ? newStack.slice(newStack.length - MAX_HISTORY) : newStack;
      return { stack: trimmed, index: trimmed.length - 1 };
    });
  }, []);

  const relationshipsById = useMemo(() => {
    const map: { [id: string]: Relationship } = {};
    for (const rel of relationships) {
        map[rel.id] = rel;
    }
    return map;
  }, [relationships]);

  const entityToRelationshipMap = useMemo(() => {
      const map: { [id: string]: string[] } = {};
      for (const entityId in entities) {
          map[entityId] = [];
      }
      for (const rel of relationships) {
          if (map[rel.fromId]) {
              map[rel.fromId].push(rel.id);
          }
          if (map[rel.toId]) {
              map[rel.toId].push(rel.id);
          }
      }
      return map;
  }, [entities, relationships]);
  
  // 바뀔 때마다 잠깐 기다렸다가 저장하고, 탭을 닫거나 숨길 때는 바로 저장한다
  const latestEntryRef = useRef<HistoryEntry>({ entities, relationships });
  latestEntryRef.current = { entities, relationships };
  useEffect(() => {
    const timer = window.setTimeout(() => saveDiagram({ entities, relationships }), 400);
    return () => window.clearTimeout(timer);
  }, [entities, relationships]);
  useEffect(() => {
    const flush = () => saveDiagram(latestEntryRef.current);
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const hasDrawing = Object.keys(entities).length > 0;
  // 새로 시작: 히스토리에 빈 보드를 쌓으므로 실수로 눌러도 되돌리기로 복구된다
  const handleClearBoard = () => {
    if (!hasDrawing) return;
    if (!window.confirm('보드의 모든 도형과 관계를 지울까요?\n지운 뒤에도 되돌리기(Ctrl+Z)로 복구할 수 있습니다.')) return;
    setEditingEntityId(null);
    setSelectedEntityId(null);
    setSelectedRelationshipId(null);
    setRelationshipCreation({ active: false, fromId: null });
    updateState(() => ({}), () => []);
  };

  const handleUndo = useCallback(() => {
    setHistoryState(prev => prev.index > 0 ? { ...prev, index: prev.index - 1 } : prev);
  }, []);
  const handleRedo = useCallback(() => {
    setHistoryState(prev => prev.index < prev.stack.length - 1 ? { ...prev, index: prev.index + 1 } : prev);
  }, []);

  const handleDeleteSelected = useCallback(() => {
    if (selectedEntityId) {
        updateState(
            (prevEntities) => {
                const newEntities = { ...prevEntities };
                delete newEntities[selectedEntityId];
                return newEntities;
            },
            (prevRels) => prevRels.filter(r => r.fromId !== selectedEntityId && r.toId !== selectedEntityId)
        );
        setSelectedEntityId(null);
    } else if (selectedRelationshipId) {
        updateState(prev => prev, (prevRels) => prevRels.filter(rel => rel.id !== selectedRelationshipId));
        setSelectedRelationshipId(null);
    }
  }, [selectedEntityId, selectedRelationshipId, updateState]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
        if (mode === 'ERD') {
            const isEditing = !!editingEntityId;
            if (isEditing) return;

            const key = e.key.toLowerCase();
            const isMod = e.ctrlKey || e.metaKey;
            if (isMod && key === 'z' && !e.shiftKey) { e.preventDefault(); handleUndo(); }
            else if (isMod && key === 'z' && e.shiftKey) { e.preventDefault(); handleRedo(); }
            else if (isMod && key === 'y') { e.preventDefault(); handleRedo(); }
            if ((e.key === 'Delete' || e.key === 'Backspace') && (selectedRelationshipId || selectedEntityId)) { handleDeleteSelected(); }
        }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mode, selectedRelationshipId, selectedEntityId, editingEntityId, handleDeleteSelected, handleUndo, handleRedo]);
  
  const handleAddEntity = (type: EntityType) => {
    const container = erdContainerRef.current;
    const spawnX = container ? container.scrollLeft + container.clientWidth / 2 - 75 : 50;
    const spawnY = container ? container.scrollTop + container.clientHeight / 2 - 40 : 50;
    
    updateState(
      (prevEntities) => {
        const count = Object.values(prevEntities).filter(e => e.type === type).length + 1;
        const newEntity: Entity = {
            id: crypto.randomUUID(),
            x: spawnX,
            y: spawnY,
            width: type === 'Action' ? 120 : 150,
            height: type === 'Action' ? 120 : 75,
            name: `${type} ${count}`,
            type: type,
        };
        return { ...prevEntities, [newEntity.id]: newEntity };
      },
      prev => prev
    );
  };

  useLayoutEffect(() => {
    if (isExporting) {
        const stage = stageRef.current;
        const layer = stage?.findOne('.mainLayer') as Konva.Layer | undefined;
        if (layer && layer.getChildren().length > 0) {
            // 그린 부분만 여백 40px을 두고 잘라서, 흰 바탕 PNG로 저장 (과제 문서에 바로 붙여 넣기 좋게)
            const PAD = 40;
            const PIXEL_RATIO = 2;
            const box = layer.getClientRect();
            const region = { x: box.x - PAD, y: box.y - PAD, width: box.width + PAD * 2, height: box.height + PAD * 2 };
            const drawing = layer.toCanvas({ ...region, pixelRatio: PIXEL_RATIO });
            const out = document.createElement('canvas');
            out.width = drawing.width;
            out.height = drawing.height;
            const ctx = out.getContext('2d');
            if (ctx) {
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(0, 0, out.width, out.height);
                ctx.drawImage(drawing, 0, 0);
                const link = document.createElement('a');
                link.download = 'erd-diagram.png';
                link.href = out.toDataURL('image/png');
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
        } else {
            alert('저장할 도형이 없습니다. 먼저 Entity를 추가해 보세요.');
        }
        setIsExporting(false);
    }
  }, [isExporting]);
  
  const handleExportImage = () => {
    setSelectedRelationshipId(null);
    setSelectedEntityId(null);
    setEditingEntityId(null);
    setIsExporting(true);
  };
  
  // 광고 크기 선택은 첫 화면 기준으로 한 번만 (광고 스크립트가 로드 시점의 <ins>를 읽기 때문)
  const [isNarrow] = useState(() => window.matchMedia('(max-width: 760px)').matches);

  const toggleRelationshipMode = () => {
    setEditingEntityId(null);
    setSelectedRelationshipId(null);
    setSelectedEntityId(null);
    setRelationshipCreation(prev => ({ active: !prev.active, fromId: null }));
  };

  return (
    <div className="page-wrapper">
      <header className="app-bar">
        <h1 className="brand">DB도우미</h1>
        <div className="mode-tabs" role="tablist" aria-label="작업 모드">
          <button type="button" role="tab" id="tab-erd" aria-selected={mode === 'ERD'} aria-controls="work-area" className={mode === 'ERD' ? 'is-on' : ''} onClick={() => setMode('ERD')}>ERD 그리기</button>
          <button type="button" role="tab" id="tab-sql" aria-selected={mode === 'SQL'} aria-controls="work-area" className={mode === 'SQL' ? 'is-on' : ''} onClick={() => setMode('SQL')}>SQL 만들기</button>
        </div>
        <a className="app-bar-link" href="#guide">사용법</a>
      </header>

      <div className="tray" role="toolbar" aria-label={mode === 'ERD' ? 'ERD 도구' : 'SQL 작업'}>
        {mode === 'ERD' ? (
          <>
            <div className="tray-group" role="group" aria-label="도형 추가">
              <button type="button" className="btn marker marker-entity" onClick={() => handleAddEntity('Entity')} title="Entity 추가">
                <svg viewBox="0 0 22 16" width="22" height="16" aria-hidden="true"><rect x="1.5" y="1.5" width="19" height="13" rx="2" fill="none" stroke="currentColor" strokeWidth="2.5"/></svg>
                Entity
              </button>
              <button type="button" className="btn marker marker-action" onClick={() => handleAddEntity('Action')} title="Action 추가">
                <svg viewBox="0 0 18 18" width="18" height="18" aria-hidden="true"><path d="M9 1.8L16.2 9 9 16.2 1.8 9z" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/></svg>
                Action
              </button>
              <button type="button" className="btn marker marker-attribute" onClick={() => handleAddEntity('Attribute')} title="Attribute 추가">
                <svg viewBox="0 0 22 16" width="22" height="16" aria-hidden="true"><ellipse cx="11" cy="8" rx="9.5" ry="6.5" fill="none" stroke="currentColor" strokeWidth="2.5"/></svg>
                Attribute
              </button>
            </div>
            <div className="tray-group" role="group" aria-label="편집">
              <button type="button" className="btn" onClick={handleUndo} disabled={historyIndex === 0} title="되돌리기 (Ctrl+Z)">되돌리기</button>
              <button type="button" className="btn" onClick={handleRedo} disabled={historyIndex === history.length - 1} title="다시 실행 (Ctrl+Y)">다시 실행</button>
              <button type="button" className="btn" onClick={handleDeleteSelected} disabled={!selectedEntityId && !selectedRelationshipId} title="선택 삭제 (Delete)">선택 삭제</button>
              <button type="button" className="btn" onClick={handleClearBoard} disabled={!hasDrawing} title="보드 전체 지우기 (되돌리기로 복구 가능)">새로 그리기</button>
            </div>
            <div className="tray-group" role="group" aria-label="도구">
              <button type="button" className={`btn ${relationshipCreation.active ? 'is-on' : ''}`} aria-pressed={relationshipCreation.active} onClick={toggleRelationshipMode}>관계 추가</button>
              <button type="button" className="btn" aria-pressed={!showCardinality} onClick={() => setShowCardinality(prev => !prev)}>{showCardinality ? '카디널리티 숨기기' : '카디널리티 보이기'}</button>
              <button type="button" className="btn" onClick={handleExportImage}>PNG로 저장</button>
            </div>
          </>
        ) : (
          <div className="tray-group" role="group" aria-label="SQL 작업">
            <button type="button" className={`btn ${sqlView === 'CREATE' ? 'is-on' : ''}`} aria-pressed={sqlView === 'CREATE'} onClick={() => setSqlView('CREATE')}>테이블 생성</button>
            <button type="button" className={`btn ${sqlView === 'ALTER' ? 'is-on' : ''}`} aria-pressed={sqlView === 'ALTER'} onClick={() => setSqlView('ALTER')}>테이블 변경</button>
          </div>
        )}
      </div>

      <main id="work-area" role="tabpanel" aria-labelledby={mode === 'ERD' ? 'tab-erd' : 'tab-sql'} className={`work-area ${mode === 'ERD' ? 'is-board' : 'is-sql'}`}>
        {mode === 'ERD' && relationshipCreation.active && (
          <p className="board-hint" role="status">{relationshipCreation.fromId ? '연결할 엔티티를 클릭하세요' : '시작할 엔티티를 클릭하세요'}</p>
        )}
        {mode === 'ERD' ? (
          <ErdView
            ref={stageRef}
            entities={entities}
            relationships={relationships}
            relationshipsById={relationshipsById}
            entityToRelationshipMap={entityToRelationshipMap}
            onStateChange={updateState}
            selectedEntityId={selectedEntityId} setSelectedEntityId={setSelectedEntityId}
            selectedRelationshipId={selectedRelationshipId} setSelectedRelationshipId={setSelectedRelationshipId}
            relationshipCreation={relationshipCreation} setRelationshipCreation={setRelationshipCreation}
            editingEntityId={editingEntityId} setEditingEntityId={setEditingEntityId}
            showCardinality={showCardinality}
            containerRef={erdContainerRef}
          />
        ) : (
          <SqlView
            view={sqlView}
            createTableState={createTableState} setCreateTableState={setCreateTableState}
            alterTableState={alterTableState} setAlterTableState={setAlterTableState}
          />
        )}
      </main>

      <footer className="page-footer">
        <p className="footer-text">
          © 2025 PRO(ProjectResolutionsOffice)
          <span>프로그램 의뢰 및 문의 <a href="mailto:autocoding.pro@gmail.com">autocoding.pro@gmail.com</a></span>
          <span><a href="/erd-guide.html">ERD 기초</a><a href="/sql-guide.html">SQL 기초</a><a href="/privacy.html">개인정보처리방침</a></span>
        </p>
        <div className="footer-ad">
          {/* 화면 크기에 맞는 광고 하나만 요청 (숨겨진 광고까지 불러오지 않음) */}
          {isNarrow ? (
            <ins className="kakao_ad_area ad-mobile"
                  data-ad-unit="DAN-NSynyUz6zR7D3J8R"
                  data-ad-width="320"
                  data-ad-height="100"></ins>
          ) : (
            <ins className="kakao_ad_area ad-desktop"
                  data-ad-unit="DAN-UYvLxRjSAWSkaXPW"
                  data-ad-width="728"
                  data-ad-height="90"></ins>
          )}
          <script type="text/javascript" src="https://t1.daumcdn.net/kas/static/ba.min.js" async></script>
        </div>
        <nav className="social-links" aria-label="PRO 채널">
          <a href="https://www.instagram.com/projectresolutionsoffice/" target="_blank" rel="noopener noreferrer" title="Instagram">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
              <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
              <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
            </svg>
            <span className="sr-only">Instagram</span>
          </a>
          <a href="https://blog.naver.com/autocoding-" target="_blank" rel="noopener noreferrer" title="Naver Blog">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="2" y="2" width="20" height="20" rx="5" stroke="currentColor" strokeWidth="2"/>
              <path d="M8 7.5h4.2c2 0 3.1.9 3.1 2.3 0 .9-.5 1.6-1.3 1.9 1 .3 1.7 1.1 1.7 2.2 0 1.6-1.2 2.6-3.3 2.6H8z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"/>
            </svg>
            <span className="sr-only">네이버 블로그</span>
          </a>
        </nav>
      </footer>
    </div>
  );
};

const container = document.getElementById('root');
if(container) {
    const root = createRoot(container);
    root.render(<App />);
}
