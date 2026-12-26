import type { GaitCorrectionPlan } from '#lib/gait/guidance';
import { getAgeSexSpeedNorm, getBmiCategoryKo } from '#lib/gait/normative';
import { getSlopeGradePct } from '#lib/gait/terrain';
import type {
	GaitAnalysisResult,
	GaitDisorderPatternId,
	GaitInferenceReport
} from '#lib/gait/types';
import { getBmiCategoryLabel, getMessages } from './messages';
import type { Locale } from './state.svelte';

interface PatternLocaleMeta {
	name: string;
	category: string;
	conditions: string[];
	summary: string;
	recommendation: string;
	rehabTips: string[];
}

const PATTERN_META: Record<GaitDisorderPatternId, Record<Exclude<Locale, 'ko'>, PatternLocaleMeta>> = {
	normal: {
		en: {
			name: 'Normal Gait Pattern',
			category: 'Normal',
			conditions: ['No pathological gait finding observed'],
			summary:
				'Left/right symmetry, joint ROM, toe clearance (MTC), and age/sex-adjusted walking speed all align with healthy references.',
			recommendation: 'Maintain regular physical activity and lower-limb strength if asymptomatic.',
			rehabTips: [
				'Left/right symmetry and normal loop bounds are well maintained.',
				'Continue lower-limb strength and ankle mobility work 3×/week to preserve push-off and MTC.'
			]
		},
		ja: {
			name: '正常歩行パターン',
			category: '正常',
			conditions: ['特異な病的歩行所見なし'],
			summary:
				'左右対称性・関節ROM・つま先クリアランス(MTC)・年齢性別基準速度はいずれも健常範囲に収まっています。',
			recommendation: '自覚症状がなければ定期的な運動と筋力維持を継続してください。',
			rehabTips: [
				'左右対称性と正常軌跡ループが良好に保たれています。',
				'週3回以上の下肢筋力・足関節柔軟性運動で推進力とMTCを維持しましょう。'
			]
		},
		zh: {
			name: '正常步态模式',
			category: '正常',
			conditions: ['未见明显病理性步态表现'],
			summary: '左右对称性、关节活动度(ROM)、足尖高度(MTC)及年龄性别参考步速均符合健康标准。',
			recommendation: '如无不适症状，建议继续保持规律运动与下肢肌力训练。',
			rehabTips: [
				'当前左右对称性与正常目标轨迹保持良好。',
				'建议每周进行 3 次以上下肢力量与踝关节柔韧性训练以维持推进力与 MTC。'
			]
		}
	},
	parkinson: {
		en: {
			name: 'Parkinsonian (Shuffling) Gait',
			category: 'Neurologic Suspect',
			conditions: [
				"Parkinson's Disease (PD)",
				'Vascular Parkinsonism',
				'Atypical Parkinsonism (MSA · PSP)',
				'Rule out NPH'
			],
			summary:
				'Stooped trunk posture, flexed stance knees, short shuffling steps, low MTC, and prolonged double support suggest an extrapyramidal pattern.',
			recommendation:
				'Consult neurology to assess tremor, rigidity, bradykinesia (UPDRS), and freezing of gait (FOG).',
			rehabTips: [
				'Use floor visual cues and rhythmic auditory stimulation (RAS) to lengthen stride and stabilize cadence.',
				'Stretch thoracic/hip flexors and strengthen extensors to ease stooping and flexed-knee stance.',
				'Practice mid-swing toe clearance (MTC ≥ 1.2 cm) and obstacle stepping to reduce trip risk.'
			]
		},
		ja: {
			name: 'パーキンソン型（小刻み）歩行',
			category: '神経学的疑い',
			conditions: [
				'パーキンソン病 (PD)',
				'血管性パーキンソニズム',
				'非定型パーキンソニズム (MSA・PSP)',
				'正常圧水頭症 (NPH) 鑑別'
			],
			summary:
				'体幹前傾、立脚期の膝屈曲、小刻みな歩幅、低いMTC、両脚支持の延長を伴う錐体外路系パターンです。',
			recommendation: '神経内科で振戦・筋強剛・無動(UPDRS)およびすくみ足(FOG)の評価を推奨します。',
			rehabTips: [
				'床面視覚キューや聴覚リズム刺激(RAS)を用いて歩幅拡大とケイデンス安定を促します。',
				'胸椎・股関節屈筋ストレッチと伸筋強化で前傾姿勢と立脚膝屈曲を改善します。',
				'遊脚中期のつま先挙上(MTC ≥ 1.2 cm)練習でつまずき転倒を予防します。'
			]
		},
		zh: {
			name: '帕金森型（碎步）步态',
			category: '神经系统疑似',
			conditions: ['帕金森病 (PD)', '血管性帕金森综合征', '非典型帕金森综合征 (MSA · PSP)', '鉴别正常压力脑积水 (NPH)'],
			summary: '伴随躯干前倾、支撑期屈膝、碎步短步幅、低 MTC 及双支撑期延长的锥体外系特征。',
			recommendation: '建议神经内科评估静止性震颤、肌强直、运动迟缓 (UPDRS) 及冻结步态 (FOG)。',
			rehabTips: [
				'利用地面视觉提示与节律性听觉刺激 (RAS) 引导加大步幅并稳定步频。',
				'拉伸胸椎与屈髋肌群并强化伸肌，减轻前倾与支撑期屈膝。',
				'加强摆动中期抬脚 (MTC ≥ 1.2 cm) 及跨障训练以防绊倒。'
			]
		}
	},
	hemiplegic: {
		en: {
			name: 'Hemiplegic (Spastic) Gait',
			category: 'Neurologic Suspect',
			conditions: ['Post-stroke Hemiplegia', 'Unilateral Cerebral Palsy', 'Unilateral UMN Lesion'],
			summary:
				'Reduced swing knee flexion (stiff-knee), stance asymmetry, and low toe clearance point to unilateral spastic gait.',
			recommendation:
				'Physiatry or neurology assessment for spasticity (MAS), strength (MRC), and ankle-foot orthosis (AFO) fit.',
			rehabTips: [
				'Gradually increase paretic single-limb support time to reduce asymmetry.',
				'Facilitate early-swing hip/knee flexion to minimize circumduction and hip-hiking.',
				'Evaluate an AFO with your clinician if equinus or foot-drop persists.'
			]
		},
		ja: {
			name: '片麻痺（痙性）歩行',
			category: '神経学的疑い',
			conditions: ['脳卒中後片麻痺', '一側性脳性麻痺', '一側上位運動ニューロン病変'],
			summary: '患側の遊脚膝屈曲制限(Stiff-knee)、立脚非対称、低MTCが認められる一側痙性パターンです。',
			recommendation: 'リハビリ科・神経内科で痙縮(MAS)・筋力(MRC)・短下肢装具(AFO)適合評価を推奨します。',
			rehabTips: [
				'患側の単脚支持時間を段階的に延ばし、立脚非対称を改善します。',
				'遊脚初期の股・膝屈曲促通により分回し歩行や骨盤挙上代償を抑えます。',
				'尖足・下垂足を伴う場合はAFO装着の適合を主治医と検討してください。'
			]
		},
		zh: {
			name: '偏瘫（痉挛性）步态',
			category: '神经系统疑似',
			conditions: ['脑卒中后偏瘫', '单侧脑瘫', '单侧上运动神经元损伤'],
			summary: '患侧摆动期屈膝受限（僵直膝）、支撑期不对称及低 MTC 提示单侧痉挛模式。',
			recommendation: '建议康复科/神经内科评估痉挛程度 (MAS)、肌力 (MRC) 及踝足矫形器 (AFO) 适配性。',
			rehabTips: [
				'渐进增加患侧单腿承重时间，减轻对健侧依赖与不对称。',
				'促进摆动早期屈髋屈膝，减少划圈步态与提髋代偿。',
				'若伴马蹄足或足下垂，建议评估 AFO 矫形器支持。'
			]
		}
	},
	crouch: {
		en: {
			name: 'Crouch (Flexed-Knee) Gait',
			category: 'Neurologic Suspect',
			conditions: [
				'Spastic Diplegic Cerebral Palsy',
				'Hamstring Contracture · Quadriceps/Soleus Weakness',
				'Rule out Incomplete SCI (AIS C/D)'
			],
			summary:
				'Persistent stance-phase knee flexion without excessive trunk stooping, markedly increasing knee extensor demand.',
			recommendation:
				'Assess hamstring/iliopsoas contracture, 3D gait lab study, and ground-reaction AFO (GRAFO) candidacy.',
			rehabTips: [
				'Stretch hamstrings and hip flexors to release stance knee flexion contractures.',
				'Prioritize quadriceps and soleus strengthening for plantarflexion-knee extension coupling.',
				'Consider a GRAFO orthosis for moderate-to-severe persistent knee flexion.'
			]
		},
		ja: {
			name: 'クラウチ歩行（膝屈曲歩行）',
			category: '神経学的疑い',
			conditions: ['痙直型両麻痺性脳性麻痺 (CP)', 'ハムストリング短縮・大腿四頭筋／ヒラメ筋低下', '不全脊髄損傷 (AIS C/D) 鑑別'],
			summary: '過度な体幹前傾を伴わずに立脚期を通じて膝屈曲が持続し、膝伸筋負荷が増大するパターンです。',
			recommendation: 'ハムストリング・腸腰筋拘縮評価、3D歩行分析、GRAFO等の装具検討を推奨します。',
			rehabTips: [
				'ハムストリングと腸腰筋ストレッチで立脚膝屈曲拘縮を緩和します。',
				'大腿四頭筋とヒラメ筋を強化し、底屈-膝伸展カップリングを改善します。',
				'中等度以上の持続屈曲には床反力型AFO(GRAFO)の検討が有効です。'
			]
		},
		zh: {
			name: '蹲伏步态 (Crouch Gait)',
			category: '神经系统疑似',
			conditions: ['痉挛型双瘫脑瘫 (CP)', '腘绳肌挛缩 · 股四头肌/比目鱼肌无力', '鉴别不完全性脊髓损伤 (AIS C/D)'],
			summary: '无明显躯干过度前倾而在支撑期持续屈膝承重，显著增加伸膝肌群负荷。',
			recommendation: '建议评估腘绳肌与髂腰肌挛缩、进行 3D 步态分析并评估地面反力型 AFO (GRAFO)。',
			rehabTips: [
				'拉伸腘绳肌与屈髋肌群以改善支撑期屈膝挛缩。',
				'重点强化股四头肌与比目鱼肌以恢复跖屈-伸膝耦合。',
				'中重度持续屈膝时可在医师评估下考虑 GRAFO 矫形器。'
			]
		}
	},
	steppage: {
		en: {
			name: 'Steppage (Foot-Drop) Gait',
			category: 'Neurologic Suspect',
			conditions: ['Peroneal Neuropathy', 'L5 Lumbar Radiculopathy', 'Peripheral Neuropathy · CMT'],
			summary:
				'Excessive hip and knee elevation during swing compensates for weak ankle dorsiflexion (foot-drop) to avoid tripping.',
			recommendation: 'Consider NCS/EMG testing, tibialis anterior strength grading, and AFO consultation.',
			rehabTips: [
				'Strengthen ankle dorsiflexors (tibialis anterior) and consider functional electrical stimulation (FES).',
				'Use an AFO to reduce compensatory hip and knee over-flexion.',
				'Practice controlled heel-strike contact instead of foot-slap during initial contact.'
			]
		},
		ja: {
			name: '鶏歩（下垂足歩行）',
			category: '神経学的疑い',
			conditions: ['総腓骨神経麻痺', 'L5腰椎神経根症', '末梢神経障害・CMT'],
			summary: '遊脚期の足背屈不全(下垂足)によるつまずきを防ぐため、股・膝を過度に持ち上げる代償歩行です。',
			recommendation: '神経伝導検査・筋電図(NCS/EMG)、前脛骨筋筋力評価、AFO相談を推奨します。',
			rehabTips: [
				'前脛骨筋（足背屈筋）強化と機能的電気刺激(FES)の適用を検討します。',
				'AFO装着で過度な股・膝挙上代償を軽減できます。',
				'初期接地では足底全面接地(Slap)ではなく踵接地を意識して練習します。'
			]
		},
		zh: {
			name: '跨阈（足下垂）步态',
			category: '神经系统疑似',
			conditions: ['腓总神经麻痹', 'L5 腰椎神经根病', '周围神经病变 · CMT'],
			summary: '摆动期踝背屈无力导致足下垂，患者过度屈髋屈膝抬脚以避免绊倒。',
			recommendation: '建议行神经传导/肌电图 (NCS/EMG)、胫骨前肌肌力评估及 AFO 咨询。',
			rehabTips: [
				'强化胫骨前肌（踝背屈肌）并评估功能性电刺激 (FES)。',
				'佩戴 AFO 可减少过度抬髋屈膝的代偿动作。',
				'初次着地时练习足跟着地，避免足底拍地。'
			]
		}
	},
	antalgic: {
		en: {
			name: 'Antalgic (Pain-Avoidance) Gait',
			category: 'Musculoskeletal Suspect',
			conditions: ['Hip/Knee Osteoarthritis (OA)', 'Lower-Limb Trauma / Meniscal Injury', 'Painful Foot/Ankle Lesion'],
			summary:
				'Swing knee flexion is preserved bilaterally, while the painful stance phase is abruptly shortened to offload weight.',
			recommendation: 'Orthopedic/physiatry imaging evaluation and offloading strategy review.',
			rehabTips: [
				'During acute pain, hold a cane on the contralateral side to offload the painful joint.',
				'After pain relief, restore left/right stance symmetry using metronome or mirror feedback.',
				'Monitor adjacent and contralateral joints for secondary overload.'
			]
		},
		ja: {
			name: '逃避性跛行（疼痛回避）',
			category: '筋骨格系の疑い',
			conditions: ['膝・股関節変形性関節症 (OA)', '下肢外傷・靱帯・半月板損傷', '足部疼痛性病変'],
			summary: '両側とも膝遊脚屈曲は保持されていますが、疼痛側の立脚期が短縮し健側へ早期に荷重移動します。',
			recommendation: '整形外科・リハビリ科で疼痛部位の画像検査および荷重分散の評価を推奨します。',
			rehabTips: [
				'急性疼痛期は健側手で杖を使い患側関節への負荷を軽減します。',
				'疼痛軽減後はメトロノームや鏡を用いて左右立脚時間の対称性を回復します。',
				'健側膝や隣接関節への二次的過負荷もあわせて確認してください。'
			]
		},
		zh: {
			name: '避痛步态',
			category: '肌肉骨骼疑似',
			conditions: ['髋/膝骨关节炎 (OA)', '下肢外伤 · 韧带/半月板损伤', '足踝疼痛性病变'],
			summary: '双侧摆动期屈膝保留，但疼痛侧支撑期明显缩短并将重心提前转移至对侧。',
			recommendation: '建议骨科/康复科行疼痛部位影像检查并评估减负荷方案。',
			rehabTips: [
				'急性疼痛期可在健侧手持拐杖以分散患侧关节负荷。',
				'疼痛缓解后利用节拍器或镜子反馈恢复左右支撑时间对称性。',
				'同步关注健侧膝及邻近关节的继发性过负荷。'
			]
		}
	},
	ataxic: {
		en: {
			name: 'Ataxic Gait',
			category: 'Neurologic Suspect',
			conditions: ['Cerebellar Ataxia', 'Sensory Ataxia', 'Vestibular Dysfunction'],
			summary:
				'Stride-time and step-length variability (CV) rise markedly with irregular trunk sway and unstable base of support.',
			recommendation: 'Neurology evaluation including SARA score, Romberg sign, proprioception, and vestibular testing.',
			rehabTips: [
				'Perform core stabilization and dynamic weight-shift balance drills to curb trunk sway.',
				'Use steady rhythmic cueing and safe base width to lower stride and step CV.',
				'Employ assistive devices (walker/cane) indoors and outdoors when fall risk is high.'
			]
		},
		ja: {
			name: '失調性歩行',
			category: '神経学的疑い',
			conditions: ['小脳性失調症', '深部感覚性失調症', '前庭機能障害'],
			summary: '一歩ごとの周期時間・歩幅の変動係数(CV)が著増し、体幹・支持基底の安定性が低下したパターンです。',
			recommendation: '神経内科でSARA評価・Romberg試験・深部感覚・前庭機能検査を推奨します。',
			rehabTips: [
				'体幹安定化と動的荷重移動訓練で左右の揺れを抑えます。',
				'一定のテンポキューイングと安定した歩隔で周期・歩幅CVを下げます。',
				'転倒リスクが高い場合は室内外で歩行器・杖などの補助具を併用します。'
			]
		},
		zh: {
			name: '共济失调步态',
			category: '神经系统疑似',
			conditions: ['小脑性共济失调', '深感觉性共济失调', '前庭功能障碍'],
			summary: '每步周期与步长变异系数 (CV) 显著升高，躯干晃动且支撑基底不稳定。',
			recommendation: '建议神经内科进行 SARA 评分、Romberg 征、本体感觉及前庭功能检查。',
			rehabTips: [
				'通过核心稳定与动态重心转移训练减轻躯干左右晃动。',
				'采用稳定节律提示与适度步宽以降低周期和步长变异系数 (CV)。',
				'高跌倒风险时在室内外配合助行器或手杖保障安全。'
			]
		}
	},
	sarcopenic_slow: {
		en: {
			name: 'Sarcopenic / Slow Frailty Gait',
			category: 'Frailty Suspect',
			conditions: ['Suspected Sarcopenia (AWGS 2019 · EWGSOP2)', 'Frailty Syndrome', 'Generalized Deconditioning'],
			summary:
				'Symmetric slow walking with prolonged double support and reduced ankle push-off without focal neurologic asymmetry.',
			recommendation: 'Screen with handgrip strength, 5-time chair stand, and body composition (skeletal muscle mass).',
			rehabTips: [
				'Combine lower-limb resistance training (calf push-off & quadriceps) with adequate protein intake.',
				'Use gradual interval walking targeting ≥ 1.0 m/s to rebuild stride and push-off power.',
				'Stretch ankles to restore terminal-stance propulsion efficiency.'
			]
		},
		ja: {
			name: 'フレイル・サルコペニア性徐行歩行',
			category: '虚弱・機能低下疑い',
			conditions: ['サルコペニア疑い (AWGS 2019・EWGSOP2)', 'フレイル症候群', '全身筋力・持久力低下'],
			summary: '一側性の神経学的非対称を伴わず、歩行速度低下・両脚支持延長・足関節推進力低下が見られます。',
			recommendation: '握力・5回立ち上がり・体組成(骨格筋量)によるサルコペニア評価を推奨します。',
			rehabTips: [
				'下肢レジスタンス運動（下腿底屈筋・大腿四頭筋）と十分なタンパク質摂取を併用します。',
				'目標速度(≥ 1.0 m/s)に向けた段階的インターバル歩行で歩幅と推進力を高めます。',
				'足関節可動域ストレッチで立脚終期の蹴り出し効率を改善します。'
			]
		},
		zh: {
			name: '肌少症 / 衰弱性缓行步态',
			category: '衰弱·功能下降疑似',
			conditions: ['疑似肌少症 (AWGS 2019 · EWGSOP2)', '衰弱综合征', '全身肌力与心肺耐力下降'],
			summary: '无明显单侧神经学不对称，但表现为步速减慢、双支撑期延长及踝蹬伸力下降。',
			recommendation: '建议结合握力、5 次起坐测试与体成分（骨骼肌量）筛查肌少症。',
			rehabTips: [
				'结合下肢抗阻训练（小腿蹬伸与股四头肌）及充足蛋白质摄入。',
				'以 ≥ 1.0 m/s 为目标开展循序渐进的间歇步行以恢复步幅与推进力。',
				'进行踝关节活动度拉伸以改善支撑末期蹬伸效率。'
			]
		}
	}
};

function translateCriteriaLabel(label: string, locale: Exclude<Locale, 'ko'>): string {
	const map: Array<[string, Record<Exclude<Locale, 'ko'>, string>]> = [
		['좌·우 비대칭 지수 (SI)', { en: 'Symmetry Index (SI)', ja: '左右非対称指数 (SI)', zh: '左右不对称指数 (SI)' }],
		['연령·성별 정상 보행 속도', { en: 'Age/Sex Speed Norm (incl. Hof v̂)', ja: '年齢・性別基準速度 (Hof v̂含む)', zh: '年龄/性别参考步速 (含 Hof v̂)' }],
		['보행 주기 변동계수 (CV)', { en: 'Stride Time CV', ja: '歩行周期変動係数 (CV)', zh: '步态周期变异系数 (CV)' }],
		['양측 유각기 무릎 굴곡', { en: 'Bilateral Swing Knee Flexion', ja: '両側遊脚膝屈曲', zh: '双侧摆动期屈膝' }],
		['입각기 무릎 신전 유지', { en: 'Stance Knee Extension', ja: '立脚膝伸展保持', zh: '支撑期伸膝维持' }],
		['중간 유각기 MTC', { en: 'Mid-Swing MTC', ja: '遊脚中期 MTC', zh: '摆动中期 MTC' }],
		['Gait Profile Score (GPS)', { en: 'Gait Profile Score (GPS)', ja: 'Gait Profile Score (GPS)', zh: '步态轮廓评分 (GPS)' }],
		['상체 전방 숙임', { en: 'Trunk Forward Lean', ja: '体幹前傾角', zh: '躯干前倾角' }],
		['체간 전방 숙임', { en: 'Stooped Trunk Posture', ja: '体幹前傾姿勢', zh: '躯干前倾姿势' }],
		['입각기 무릎 굴곡 강직', { en: 'Stance Flexed-Knee Rigidity', ja: '立脚期膝屈曲硬直', zh: '支撑期屈膝僵直' }],
		['보행 속도 저하', { en: 'Reduced Gait Speed', ja: '歩行速度低下', zh: '步速减慢' }],
		['신장 대비 짧은 보폭', { en: 'Short Step Length (%H)', ja: '身長比で短い歩幅', zh: '相对身高短步长' }],
		['입각기 / 양하지 지지 연장', { en: 'Prolonged Stance / DS', ja: '立脚期・両脚支持延長', zh: '支撑期 / 双支撑延长' }],
		['낮은 발끝 여유고', { en: 'Low Toe Clearance (MTC)', ja: '低いつま先余裕高 (MTC)', zh: '低足尖高度 (MTC)' }],
		['무릎 가동범위 (ROM) 감소', { en: 'Reduced Knee ROM', ja: '膝関節ROM減少', zh: '膝关节活动度降低' }],
		['대칭적 패턴', { en: 'Symmetric Pattern (excl. hemi)', ja: '対称パターン（片麻痺鑑別）', zh: '对称模式（鉴别偏瘫）' }],
		['뚜렷한 좌·우 비대칭 지수', { en: 'Marked Asymmetry (SI)', ja: '顕著な左右非対称 (SI)', zh: '显著左右不对称 (SI)' }],
		['편측 무릎 유각 굴곡 제한', { en: 'Unilateral Stiff-Knee Swing', ja: '一側遊脚膝屈曲制限', zh: '单侧僵直膝摆动' }],
		['편측 입각기 비대칭', { en: 'Stance-Phase Asymmetry', ja: '一側立脚非対称', zh: '单侧支撑不对称' }],
		['환측 발끝 여유고 저하 또는 첨족', { en: 'Low MTC / Equinus Ankle', ja: '低MTC・尖足傾向', zh: '低 MTC 或马蹄足' }],
		['규칙적 리듬', { en: 'Regular Rhythm (excl. ataxia)', ja: '規則的リズム（失調鑑別）', zh: '节律规整（鉴别共济失调）' }],
		['입각기 지속 무릎 굴곡', { en: 'Persistent Stance Knee Flexion', ja: '立脚期持続膝屈曲', zh: '支撑期持续屈膝' }],
		['입각기 최소 무릎 굴곡 상승', { en: 'Elevated Min Stance Knee', ja: '立脚最小膝屈曲上昇', zh: '支撑期最小屈膝升高' }],
		['파킨슨형 과다 숙임 부재', { en: 'No Excessive Stooping', ja: '過度な前傾なし', zh: '无明显过度前倾' }],
		['유각기 무릎 굴곡 보존', { en: 'Preserved Swing Knee Flexion', ja: '遊脚期膝屈曲の保持', zh: '摆动期屈膝保留' }],
		['발처짐', { en: 'Foot-Drop (Plantarflexion)', ja: '下垂足（強い底屈）', zh: '足下垂（重度跖屈）' }],
		['보상적 무릎 과굴곡', { en: 'Compensatory Knee Hyperflexion', ja: '代償的膝過屈曲', zh: '代偿性过度屈膝' }],
		['중간 유각기 과다 MTC', { en: 'Excessive Mid-Swing MTC', ja: '遊脚中期 MTC 過大', zh: '摆动中期 MTC 过高' }],
		['고관절 과다 거상', { en: 'High Hip Elevation (ROM)', ja: '股関節過大挙上 (ROM)', zh: '髋关节过度抬高 (ROM)' }],
		['뚜렷한 입각기 시간 비대칭', { en: 'Marked Stance Time Asymmetry', ja: '顕著な立脚時間非対称', zh: '显著支撑时间不对称' }],
		['전체 비대칭 지수', { en: 'Overall Symmetry Index (SI)', ja: '全体非対称指数 (SI)', zh: '整体不对称指数 (SI)' }],
		['양측 무릎 유각 굴곡 보존', { en: 'Bilateral Swing Knee Preserved', ja: '両側遊脚膝屈曲保持', zh: '双侧摆动屈膝保留' }],
		['규칙적 보행 리듬', { en: 'Regular Walking Rhythm', ja: '規則的歩行リズム', zh: '步行节律规整' }],
		['보폭 변동계수', { en: 'Step Length CV', ja: '歩幅変動係数 (CV)', zh: '步长变异系数 (CV)' }],
		['상체 좌우 동요 / 넓은 보간', { en: 'Trunk Sway / Wide Base', ja: '体幹揺れ・広い歩隔', zh: '躯干晃动 / 宽步宽' }],
		['관절 ROM 보존', { en: 'Preserved Joint ROM', ja: '関節ROM保持', zh: '关节活动度保留' }],
		['비편측성', { en: 'Non-Lateralized', ja: '非偏側性', zh: '非单侧性' }],
		['느린 보행 속도', { en: 'Slow Speed (AWGS + Age)', ja: '歩行速度低下（AWGS・年齢基準）', zh: '步速偏慢（AWGS 与年龄标准）' }],
		['대칭적 보행', { en: 'Symmetric Gait', ja: '対称歩行', zh: '对称步态' }],
		['양하지 지지기 연장', { en: 'Prolonged Double Support', ja: '両脚支持期延長', zh: '双支撑期延长' }],
		['직립 체간', { en: 'Upright Trunk', ja: '直立姿勢', zh: '躯干直立' }],
		['입각기 무릎 웅크림 부재', { en: 'No Crouch Knee Flexion', ja: '立脚膝クラウチなし', zh: '无支撑期蹲伏屈膝' }],
		['발목 추진 가동범위', { en: 'Reduced Ankle ROM', ja: '足関節推進ROM低下', zh: '踝推进活动度降低' }]
	];
	const hit = map.find(([koKey]) => label.includes(koKey));
	return hit ? hit[1][locale] : label;
}

function stripKoreanTokens(text: string, locale: Exclude<Locale, 'ko'>): string {
	return text
		.replace(/또는/g, locale === 'en' ? 'or' : locale === 'ja' ? 'または' : '或')
		.replace(/및/g, locale === 'en' ? '&' : locale === 'ja' ? 'および' : '及')
		.replace(/차이/g, locale === 'en' ? 'diff' : locale === 'ja' ? '差' : '差')
		.replace(/최소/g, locale === 'en' ? 'min' : locale === 'ja' ? '最小' : '最小')
		.replace(/입각 차이/g, locale === 'en' ? 'stance diff' : locale === 'ja' ? '立脚差' : '支撑差')
		.replace(/입각/g, locale === 'en' ? 'stance' : locale === 'ja' ? '立脚' : '支撑')
		.replace(/발목/g, locale === 'en' ? 'ankle' : locale === 'ja' ? '足関節' : '踝')
		.replace(/동요/g, locale === 'en' ? 'sway' : locale === 'ja' ? '揺れ' : '晃动')
		.replace(/폭/g, locale === 'en' ? 'width' : locale === 'ja' ? '幅' : '宽');
}

export function localizeInferenceReport(
	report: GaitInferenceReport,
	result: GaitAnalysisResult,
	locale: Locale
): GaitInferenceReport {
	if (locale === 'ko') return report;
	const t = getMessages(locale);

	const mapCandidate = (cand: GaitInferenceReport['primary']) => {
		const meta = PATTERN_META[cand.id][locale];
		return {
			...cand,
			nameKo: meta.name,
			categoryKo: meta.category as typeof cand.categoryKo,
			associatedConditions: meta.conditions,
			summaryKo: meta.summary,
			clinicalRecommendation: meta.recommendation,
			criteria: cand.criteria.map((c) => ({
				...c,
				label: translateCriteriaLabel(c.label, locale),
				observed: stripKoreanTokens(c.observed, locale),
				threshold: stripKoreanTokens(c.threshold, locale)
			}))
		};
	};

	const maxCycles = Math.max(result.cycleCurves.leftCycleCount, result.cycleCurves.rightCycleCount);
	let confidenceReason = {
		en: 'Computed from sufficient gait cycles and clear landmark visibility.',
		ja: '十分な歩行周期と高い関節検出率から算出されました。',
		zh: '基于充足的步态周期与良好的关键点可见度计算。'
	}[locale];
	if (result.terrain && result.terrain.type !== 'level') {
		confidenceReason = {
			en: 'Screening model is calibrated for level walking; incline/stair flexion may affect scores.',
			ja: '本逆推論は平地歩行基準です。坂道・階段では正常な適応屈曲が影響する場合があります。',
			zh: '当前逆向推断针对平地校准；上坡/上楼时的正常适应屈曲可能影响评分。'
		}[locale];
	} else if (result.validFrameRatio < 0.65 || maxCycles < 2) {
		confidenceReason = {
			en: `Low detection ratio (${Math.round(result.validFrameRatio * 100)}%) or cycles (${maxCycles}); interpret cautiously.`,
			ja: `検出率(${Math.round(result.validFrameRatio * 100)}%)または周期数(${maxCycles})が低いため参考値としてご覧ください。`,
			zh: `检出率 (${Math.round(result.validFrameRatio * 100)}%) 或完整周期 (${maxCycles}) 偏低，仅供参考。`
		}[locale];
	} else if (maxCycles < 3) {
		confidenceReason = {
			en: `Only ${maxCycles} full cycles detected; 4+ strides improve classification stability.`,
			ja: `完全周期が${maxCycles}回のため、4歩以上の撮影で判定が安定します。`,
			zh: `仅检测到 ${maxCycles} 个完整周期，建议拍摄 4 步以上以提高稳定性。`
		}[locale];
	}

	const m = result.metrics;
	const minMtc = Math.min(m.leftMtcCm, m.rightMtcCm);
	const fallRiskReasons: string[] = [];
	if (minMtc < 1.0) {
		fallRiskReasons.push(
			{
				en: `Low min toe clearance (MTC ${minMtc.toFixed(2)} cm < 1.0 cm)`,
				ja: `低いつま先余裕高 (MTC ${minMtc.toFixed(2)} cm < 1.0 cm)`,
				zh: `最小足尖高度偏低 (MTC ${minMtc.toFixed(2)} cm < 1.0 cm)`
			}[locale]
		);
	}
	if (m.gaitSpeedMs > 0 && m.gaitSpeedMs < 0.8) {
		fallRiskReasons.push(
			{
				en: `Slow gait speed (${m.gaitSpeedMs.toFixed(2)} m/s < 0.8 m/s)`,
				ja: `歩行速度低下 (${m.gaitSpeedMs.toFixed(2)} m/s < 0.8 m/s)`,
				zh: `步速偏慢 (${m.gaitSpeedMs.toFixed(2)} m/s < 0.8 m/s)`
			}[locale]
		);
	}
	if (m.strideTimeVariabilityCv >= 5.0) {
		fallRiskReasons.push(
			{
				en: `High stride variability (CV ${m.strideTimeVariabilityCv.toFixed(1)}% ≥ 5.0%)`,
				ja: `高い周期変動性 (CV ${m.strideTimeVariabilityCv.toFixed(1)}% ≥ 5.0%)`,
				zh: `周期变异性偏高 (CV ${m.strideTimeVariabilityCv.toFixed(1)}% ≥ 5.0%)`
			}[locale]
		);
	}
	if (m.doubleSupportPct >= 30) {
		fallRiskReasons.push(
			{
				en: `Prolonged double support (${m.doubleSupportPct.toFixed(0)}% ≥ 30%)`,
				ja: `両脚支持期延長 (${m.doubleSupportPct.toFixed(0)}% ≥ 30%)`,
				zh: `双支撑期延长 (${m.doubleSupportPct.toFixed(0)}% ≥ 30%)`
			}[locale]
		);
	}
	if (m.symmetryIndexPct >= 14) {
		fallRiskReasons.push(
			{
				en: `Marked asymmetry (SI ${m.symmetryIndexPct.toFixed(1)}% ≥ 14%)`,
				ja: `大きな左右非対称 (SI ${m.symmetryIndexPct.toFixed(1)}% ≥ 14%)`,
				zh: `显著左右不对称 (SI ${m.symmetryIndexPct.toFixed(1)}% ≥ 14%)`
			}[locale]
		);
	}

	return {
		...report,
		primary: mapCandidate(report.primary),
		candidates: report.candidates.map(mapCandidate),
		confidenceReason,
		fallRiskReasons,
		disclaimer: t.inference.disclaimer
	};
}

export function localizeCorrectionPlan(
	plan: GaitCorrectionPlan,
	result: GaitAnalysisResult,
	locale: Locale
): GaitCorrectionPlan {
	if (locale === 'ko') return plan;
	const primaryId = result.inference?.primary.id ?? 'normal';
	const tips = PATTERN_META[primaryId][locale].rehabTips;
	const m = result.metrics;
	const speedNorm = getAgeSexSpeedNorm(result.demographics, result.heightCm);
	const sideLabel = plan.focusSide === 'left' ? (locale === 'en' ? 'L' : '左') : locale === 'en' ? 'R' : '右';

	const areaMap: Record<string, Record<Exclude<Locale, 'ko'>, string>> = {
		step_reach: { en: 'Forward Reach · Step', ja: '前方到達・歩幅', zh: '前向到达 · 步长' },
		mtc_height: { en: 'Toe Clearance (MTC)', ja: 'つま先クリアランス (MTC)', zh: '足尖高度 (MTC)' },
		knee_curve: { en: `Knee Curve (${sideLabel})`, ja: `膝軌跡 (${sideLabel})`, zh: `膝关节轨迹 (${sideLabel})` },
		hip_curve: { en: `Hip Ext · ROM (${sideLabel})`, ja: `股関節伸展・ROM (${sideLabel})`, zh: `髋伸展 · ROM (${sideLabel})` },
		ankle_curve: { en: `Ankle Curve (${sideLabel})`, ja: `足関節軌跡 (${sideLabel})`, zh: `踝关节轨迹 (${sideLabel})` },
		symmetry_trunk: { en: 'Symmetry (SI) · Trunk', ja: '対称性 (SI)・体幹', zh: '对称性 (SI) · 躯干' }
	};

	const normalizeText = (s: string) =>
		s
			.replace(/전방 확장/g, locale === 'en' ? 'Extend forward' : locale === 'ja' ? '前方拡大' : '前向加大')
			.replace(/보폭 조절/g, locale === 'en' ? 'Adjust step' : locale === 'ja' ? '歩幅調整' : '调整步长')
			.replace(/발끝 거상/g, locale === 'en' ? 'Lift toe' : locale === 'ja' ? 'つま先挙上' : '抬高足尖')
			.replace(/과거상 완화/g, locale === 'en' ? 'Reduce lift' : locale === 'ja' ? '過挙上緩和' : '减小抬高')
			.replace(/입각 신전/g, locale === 'en' ? 'Extend stance' : locale === 'ja' ? '立脚伸展' : '支撑伸膝')
			.replace(/유각 굴곡/g, locale === 'en' ? 'Flex swing' : locale === 'ja' ? '遊脚屈曲' : '摆动屈膝')
			.replace(/과굴곡 완화/g, locale === 'en' ? 'Reduce flex' : locale === 'ja' ? '過屈曲緩和' : '减小过屈')
			.replace(/후방 신전/g, locale === 'en' ? 'Hip extend' : locale === 'ja' ? '後方伸展' : '髋后伸')
			.replace(/가동 확대/g, locale === 'en' ? 'Increase ROM' : locale === 'ja' ? '可動拡大' : '扩大活动度')
			.replace(/배측 확보/g, locale === 'en' ? 'Dorsiflex' : locale === 'ja' ? '背屈確保' : '恢复背屈')
			.replace(/추진 강화/g, locale === 'en' ? 'Push-off +' : locale === 'ja' ? '推進強化' : '蹬伸增强')
			.replace(/자세 교정/g, locale === 'en' ? 'Posture' : locale === 'ja' ? '姿勢矯正' : '姿势矫正')
			.replace(/대칭 회복/g, locale === 'en' ? 'Symmetry' : locale === 'ja' ? '対称回復' : '对称恢复')
			.replace(/유지/g, locale === 'en' ? 'Maintain' : locale === 'ja' ? '維持' : '维持')
			.replace(/정상 범위/g, locale === 'en' ? 'On target' : locale === 'ja' ? '正常範囲' : '正常范围')
			.replace(/확장/g, locale === 'en' ? 'longer' : locale === 'ja' ? '拡大' : '加大')
			.replace(/조절/g, locale === 'en' ? 'adjust' : locale === 'ja' ? '調整' : '调整')
			.replace(/거상/g, locale === 'en' ? 'lift' : locale === 'ja' ? '挙上' : '抬高')
			.replace(/완화/g, locale === 'en' ? 'reduce' : locale === 'ja' ? '緩和' : '减小')
			.replace(/입각/g, locale === 'en' ? 'Stance' : locale === 'ja' ? '立脚' : '支撑')
			.replace(/유각 최저/g, locale === 'en' ? 'Swing min' : locale === 'ja' ? '遊脚最小' : '摆动最低')
			.replace(/유각/g, locale === 'en' ? 'Swing' : locale === 'ja' ? '遊脚' : '摆动')
			.replace(/말기/g, locale === 'en' ? 'TSt' : locale === 'ja' ? '終期' : '末期')
			.replace(/추진 강화/g, locale === 'en' ? 'Push-off +' : locale === 'ja' ? '推進強化' : '推进增强')
			.replace(/추진 저측/g, locale === 'en' ? 'Push-off' : locale === 'ja' ? '推進底屈' : '蹬伸跖屈')
			.replace(/추진/g, locale === 'en' ? 'Push' : locale === 'ja' ? '推進' : '蹬伸')
			.replace(/배측/g, locale === 'en' ? 'Dorsi' : locale === 'ja' ? '背屈' : '背屈')
			.replace(/펴기/g, locale === 'en' ? 'extend' : locale === 'ja' ? '伸展' : '伸直')
			.replace(/굴곡/g, locale === 'en' ? 'flex' : locale === 'ja' ? '屈曲' : '屈曲')
			.replace(/신전/g, locale === 'en' ? 'ext' : locale === 'ja' ? '伸展' : '伸展')
			.replace(/세우기/g, locale === 'en' ? 'upright' : locale === 'ja' ? '起こす' : '挺直')
			.replace(/상체/g, locale === 'en' ? 'Trunk' : locale === 'ja' ? '体幹' : '躯干')
			.replace(/체간/g, locale === 'en' ? 'Trunk' : locale === 'ja' ? '体幹' : '躯干')
			.replace(/개선/g, locale === 'en' ? 'improve' : locale === 'ja' ? '改善' : '改善');

	const priorityCount = plan.targets.filter((t) => t.status === 'priority').length;
	const adjustCount = plan.targets.filter((t) => t.status === 'adjust').length;
	const speedNote =
		m.gaitSpeedMs > 0 && m.gaitSpeedMs < speedNorm[0] * 0.9
			? {
					en: ` Gait speed is below the age/sex reference (${speedNorm[0].toFixed(2)}–${speedNorm[1].toFixed(2)} m/s).`,
					ja: ` 歩行速度は年齢・性別基準(${speedNorm[0].toFixed(2)}–${speedNorm[1].toFixed(2)} m/s)を下回っています。`,
					zh: ` 步速低于年龄/性别参考范围 (${speedNorm[0].toFixed(2)}–${speedNorm[1].toFixed(2)} m/s)。`
				}[locale]
			: '';

	const summaryKo =
		plan.overallStatus === 'optimal'
			? {
					en: `Current trajectory closely matches the healthy reference loop (GPS ${(result.inference?.gps.gpsDeg ?? 0).toFixed(1)}°).${speedNote}`,
					ja: `現在の軌跡は正常歩行目標ループに近い状態です（GPS ${(result.inference?.gps.gpsDeg ?? 0).toFixed(1)}°）。${speedNote}`,
					zh: `当前轨迹与健康成人目标闭环高度接近（GPS ${(result.inference?.gps.gpsDeg ?? 0).toFixed(1)}°）。${speedNote}`
				}[locale]
			: {
					en: `To converge toward a normal gait loop: ${priorityCount} priority and ${adjustCount} minor adjustment domain(s) identified.${speedNote}`,
					ja: `正常歩行軌跡に近づけるため、重点矯正 ${priorityCount}件・調整 ${adjustCount}件が抽出されました。${speedNote}`,
					zh: `为趋近正常步态轨迹，识别出 ${priorityCount} 项重点矫正与 ${adjustCount} 项微调维度。${speedNote}`
				}[locale];

	const guideById: Record<string, Record<Exclude<Locale, 'ko'>, string>> = {
		step_reach: {
			en: 'Extend forefoot landing toward the dashed target line to restore step length.',
			ja: '初期接地(IC)の足先を目標破線まで前方に運び、歩幅を確保します。',
			zh: '将初次着地足尖向前延伸至目标虚线以恢复步长。'
		},
		mtc_height: {
			en: 'Keep mid-swing toe clearance within 1.2–2.0 cm to balance trip safety and efficiency.',
			ja: '遊脚中期のつま先余裕高を1.2–2.0 cmに保ち、転倒リスクと効率を両立します。',
			zh: '将摆动中期足尖高度保持在 1.2–2.0 cm 以兼顾安全与效率。'
		},
		knee_curve: {
			en: 'Match stance knee extension (0–8°) and swing flexion (56–66°) inside ±1SD reference.',
			ja: '立脚膝伸展(0–8°)と遊脚屈曲(56–66°)を正常±1SD範囲へ近づけます。',
			zh: '将支撑伸膝 (0–8°) 与摆动屈膝 (56–66°) 调整至 ±1SD 参考带内。'
		},
		hip_curve: {
			en: 'Restore terminal-stance hip extension (−12°) to improve stride length and propulsion.',
			ja: '立脚終期(TSt)の股関節伸展(−12°)を確保し、歩幅と推進力を高めます。',
			zh: '改善支撑末期髋后伸 (−12°) 以增加步幅和推进力。'
		},
		ankle_curve: {
			en: 'Balance swing dorsiflexion (0~+2°) and pre-swing push-off (−14~−16°).',
			ja: '遊脚期の背屈確保(0〜+2°)と前遊脚期の底屈推進(−14〜−16°)を整えます。',
			zh: '平衡摆动期背屈 (0~+2°) 与摆动前期跖屈蹬伸 (−14~−16°)。'
		},
		symmetry_trunk: {
			en: 'Keep trunk upright (0–8°) and balance left/right stance time to achieve SI < 5%.',
			ja: '体幹を直立(0–8°)に保ち左右立脚時間を揃えて SI < 5% を目指します。',
			zh: '保持躯干直立 (0–8°) 并均衡左右支撑时间，目标 SI < 5%。'
		}
	};

	return {
		...plan,
		summaryKo,
		targets: plan.targets.map((tg) => ({
			...tg,
			areaKo: areaMap[tg.id]?.[locale] ?? tg.areaKo,
			currentText: normalizeText(tg.currentText),
			targetText: normalizeText(tg.targetText),
			deltaText: normalizeText(tg.deltaText),
			directionKo: normalizeText(tg.directionKo),
			guidanceKo: tg.status === 'ok'
				? {
						en: 'Within healthy reference range.',
						ja: '正常参照範囲を維持しています。',
						zh: '处于正常参考范围内。'
					}[locale]
				: (guideById[tg.id]?.[locale] ?? tg.guidanceKo)
		})),
		rehabTips: tips
	};
}

export function buildLocalizedFindings(result: GaitAnalysisResult, locale: Locale): string[] {
	if (locale === 'ko') return result.metrics.findings;
	const m = result.metrics;
	const terrain = result.terrain;
	const out: string[] = [];

	if (terrain?.type === 'incline') {
		const g = getSlopeGradePct(terrain.slopeDeg).toFixed(1);
		out.push(
			{
				en: `Uphill walking at ${terrain.slopeDeg.toFixed(1)}° (${g}% grade): horizontal speed ${m.gaitSpeedMs.toFixed(2)} m/s, vertical ascent ${m.verticalSpeedMs.toFixed(2)} m/s, cadence ${m.cadenceSpm.toFixed(0)} spm.`,
				ja: `坂道歩行 ${terrain.slopeDeg.toFixed(1)}° (${g}%勾配): 水平速度 ${m.gaitSpeedMs.toFixed(2)} m/s、上昇速度 ${m.verticalSpeedMs.toFixed(2)} m/s、ケイデンス ${m.cadenceSpm.toFixed(0)} spm。`,
				zh: `上坡行走 ${terrain.slopeDeg.toFixed(1)}° (${g}% 坡度)：水平速度 ${m.gaitSpeedMs.toFixed(2)} m/s，垂直爬升 ${m.verticalSpeedMs.toFixed(2)} m/s，步频 ${m.cadenceSpm.toFixed(0)} spm。`
			}[locale]
		);
		out.push(
			{
				en: `Incline adaptation shows trunk lean ${m.meanTrunkLeanDeg.toFixed(1)}°, hip ROM ${m.leftHipRomDeg.toFixed(0)}°/${m.rightHipRomDeg.toFixed(0)}°, knee ROM ${m.leftKneeRomDeg.toFixed(0)}°/${m.rightKneeRomDeg.toFixed(0)}° (Lay 2006 · McIntosh 2006).`,
				ja: `坂道適応として体幹前傾 ${m.meanTrunkLeanDeg.toFixed(1)}°、股ROM ${m.leftHipRomDeg.toFixed(0)}°/${m.rightHipRomDeg.toFixed(0)}°、膝ROM ${m.leftKneeRomDeg.toFixed(0)}°/${m.rightKneeRomDeg.toFixed(0)}° が観察されます。`,
				zh: `上坡适应表现为躯干前倾 ${m.meanTrunkLeanDeg.toFixed(1)}°、髋 ROM ${m.leftHipRomDeg.toFixed(0)}°/${m.rightHipRomDeg.toFixed(0)}°、膝 ROM ${m.leftKneeRomDeg.toFixed(0)}°/${m.rightKneeRomDeg.toFixed(0)}°。`
			}[locale]
		);
		return out;
	}

	if (terrain?.type === 'stairs') {
		out.push(
			{
				en: `Stair ascent (${terrain.stairRiserCm.toFixed(1)} cm riser × ${terrain.stairTreadCm.toFixed(0)} cm tread, pitch ${m.effectiveSlopeDeg.toFixed(1)}°): vertical ascent ${m.verticalSpeedMs.toFixed(2)} m/s, cadence ${m.cadenceSpm.toFixed(0)} spm.`,
				ja: `階段昇段（蹴上げ ${terrain.stairRiserCm.toFixed(1)} cm × 踏面 ${terrain.stairTreadCm.toFixed(0)} cm・勾配 ${m.effectiveSlopeDeg.toFixed(1)}°）: 上昇速度 ${m.verticalSpeedMs.toFixed(2)} m/s、ケイデンス ${m.cadenceSpm.toFixed(0)} spm。`,
				zh: `上楼（踢面 ${terrain.stairRiserCm.toFixed(1)} cm × 踏面 ${terrain.stairTreadCm.toFixed(0)} cm，倾角 ${m.effectiveSlopeDeg.toFixed(1)}°）：垂直爬升 ${m.verticalSpeedMs.toFixed(2)} m/s，步频 ${m.cadenceSpm.toFixed(0)} spm。`
			}[locale]
		);
		out.push(
			{
				en: `Stance ratio L ${m.leftStancePct.toFixed(0)}% / R ${m.rightStancePct.toFixed(0)}%, peak knee flexion L ${m.leftPeakKneeFlexDeg.toFixed(0)}° / R ${m.rightPeakKneeFlexDeg.toFixed(0)}° (McFadyen & Winter 1988 · Riener 2002).`,
				ja: `立脚比率 左 ${m.leftStancePct.toFixed(0)}% / 右 ${m.rightStancePct.toFixed(0)}%、最大膝屈曲 左 ${m.leftPeakKneeFlexDeg.toFixed(0)}° / 右 ${m.rightPeakKneeFlexDeg.toFixed(0)}°。`,
				zh: `支撑期占比 左 ${m.leftStancePct.toFixed(0)}% / 右 ${m.rightStancePct.toFixed(0)}%，最大屈膝 左 ${m.leftPeakKneeFlexDeg.toFixed(0)}° / 右 ${m.rightPeakKneeFlexDeg.toFixed(0)}°。`
			}[locale]
		);
		return out;
	}

	const norm = getAgeSexSpeedNorm(result.demographics, result.heightCm);
	if (m.gaitSpeedMs > 0) {
		out.push(
			{
				en: `Gait speed ${m.gaitSpeedMs.toFixed(2)} m/s (ref ${norm[0].toFixed(2)}–${norm[1].toFixed(2)} m/s), cadence ${m.cadenceSpm.toFixed(0)} spm, stride ${m.strideLengthCm.toFixed(0)} cm (Hof Fr ${m.hof.froudeNumber.toFixed(2)}, v̂ ${m.hof.dimensionlessSpeed.toFixed(2)}).`,
				ja: `歩行速度 ${m.gaitSpeedMs.toFixed(2)} m/s（基準 ${norm[0].toFixed(2)}–${norm[1].toFixed(2)} m/s）、ケイデンス ${m.cadenceSpm.toFixed(0)} spm、ストライド ${m.strideLengthCm.toFixed(0)} cm（Fr ${m.hof.froudeNumber.toFixed(2)}）。`,
				zh: `步速 ${m.gaitSpeedMs.toFixed(2)} m/s（参考 ${norm[0].toFixed(2)}–${norm[1].toFixed(2)} m/s），步频 ${m.cadenceSpm.toFixed(0)} spm，步幅 ${m.strideLengthCm.toFixed(0)} cm（Fr ${m.hof.froudeNumber.toFixed(2)}）。`
			}[locale]
		);
	}

	if (m.hof.bmi !== null && m.hof.bmi >= 30 && m.hof.relativeKneeLoadFactor !== null) {
		const cat = getBmiCategoryKo(m.hof.bmi);
		const catText = cat ? getBmiCategoryLabel(cat.level, locale) : '';
		out.push(
			{
				en: `High BMI (${m.hof.bmi.toFixed(1)}, ${catText}) elevates estimated relative medial knee load to ${m.hof.relativeKneeLoadFactor.toFixed(2)}× with wider step width (${m.frontal.meanStepWidthCm.toFixed(1)} cm).`,
				ja: `高BMI（${m.hof.bmi.toFixed(1)}・${catText}）により推定相対膝負荷指数は ${m.hof.relativeKneeLoadFactor.toFixed(2)}× となり、歩隔拡大（${m.frontal.meanStepWidthCm.toFixed(1)} cm）が伴います。`,
				zh: `高 BMI（${m.hof.bmi.toFixed(1)}，${catText}）使估算相对膝关节负荷指数升至 ${m.hof.relativeKneeLoadFactor.toFixed(2)}×，伴步宽增宽（${m.frontal.meanStepWidthCm.toFixed(1)} cm）。`
			}[locale]
		);
	}

	out.push(
		m.symmetryIndexPct >= 14
			? {
					en: `Marked left/right asymmetry (SI ${m.symmetryIndexPct.toFixed(1)}%, norm < 5%). Inspect stance duration and swing knee flexion differences.`,
					ja: `左右非対称指数が ${m.symmetryIndexPct.toFixed(1)}%（基準 < 5%）と大きく、立脚時間と膝屈曲差の確認を推奨します。`,
					zh: `左右不对称指数显著升高（SI ${m.symmetryIndexPct.toFixed(1)}%，参考 < 5%），建议核查支撑时间与摆动屈膝差异。`
				}[locale]
			: {
					en: `Balanced rhythm with symmetry index ${m.symmetryIndexPct.toFixed(1)}% (norm < 5%) and stride CV ${m.strideTimeVariabilityCv.toFixed(1)}%.`,
					ja: `対称性指数 ${m.symmetryIndexPct.toFixed(1)}%（基準 < 5%）・周期CV ${m.strideTimeVariabilityCv.toFixed(1)}% です。`,
					zh: `对称性指数 ${m.symmetryIndexPct.toFixed(1)}%（参考 < 5%），周期变异系数 CV ${m.strideTimeVariabilityCv.toFixed(1)}%。`
				}[locale]
	);

	const minMtc = Math.min(m.leftMtcCm, m.rightMtcCm);
	const maxMtc = Math.max(m.leftMtcCm, m.rightMtcCm);
	if (minMtc < 1.0) {
		out.push(
			{
				en: `Low mid-swing MTC (L ${m.leftMtcCm.toFixed(1)} / R ${m.rightMtcCm.toFixed(1)} cm, norm 1.2–2.0 cm), indicating elevated trip/fall risk.`,
				ja: `遊脚中期MTCが低下（左 ${m.leftMtcCm.toFixed(1)} / 右 ${m.rightMtcCm.toFixed(1)} cm、基準 1.2–2.0 cm）しており転倒リスクに注意が必要です。`,
				zh: `摆动中期 MTC 偏低（左 ${m.leftMtcCm.toFixed(1)} / 右 ${m.rightMtcCm.toFixed(1)} cm，参考 1.2–2.0 cm），提示绊倒跌倒风险升高。`
			}[locale]
		);
	} else if (maxMtc >= 3.2) {
		out.push(
			{
				en: `Elevated mid-swing MTC (L ${m.leftMtcCm.toFixed(1)} / R ${m.rightMtcCm.toFixed(1)} cm), suggestive of compensatory steppage gait.`,
				ja: `遊脚中期MTCが高値（左 ${m.leftMtcCm.toFixed(1)} / 右 ${m.rightMtcCm.toFixed(1)} cm）で、下垂足代償（鶏歩）が疑われます。`,
				zh: `摆动中期 MTC 过高（左 ${m.leftMtcCm.toFixed(1)} / 右 ${m.rightMtcCm.toFixed(1)} cm），提示代偿性跨阈步态。`
			}[locale]
		);
	}

	if (m.meanTrunkLeanDeg >= 13) {
		out.push(
			{
				en: `Mean forward trunk lean of ${m.meanTrunkLeanDeg.toFixed(1)}° suggests a stooped (Parkinsonian-like) posture.`,
				ja: `体幹平均前傾角 ${m.meanTrunkLeanDeg.toFixed(1)}° と前傾姿勢（パーキンソン型）が認められます。`,
				zh: `躯干平均前倾 ${m.meanTrunkLeanDeg.toFixed(1)}°，呈现帕金森样前倾姿势。`
			}[locale]
		);
	}

	if (m.strideTimeVariabilityCv >= 6.5) {
		out.push(
			{
				en: `Elevated stride-time variability (CV ${m.strideTimeVariabilityCv.toFixed(1)}%, norm < 3%) suggests ataxic or irregular gait timing.`,
				ja: `歩行周期CVが ${m.strideTimeVariabilityCv.toFixed(1)}%（基準 < 3%）と高く、失調性リズム不安定が疑われます。`,
				zh: `步态周期变异系数偏高（CV ${m.strideTimeVariabilityCv.toFixed(1)}%，参考 < 3%），提示共济失调或节律不稳。`
			}[locale]
		);
	}

	return out;
}
